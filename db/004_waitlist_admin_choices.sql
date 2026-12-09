BEGIN;

CREATE OR REPLACE VIEW public.website_waitlist_admin_entries AS
WITH activity AS (
    SELECT email, created_at AS requested_at,
        greatest(created_at, consent_at, confirmation_requested_at, confirmed_at, withdrawn_at) AS changed_at
    FROM public.waitlist_entries
    UNION ALL
    SELECT email, requested_at, greatest(requested_at, confirmed_at, withdrawn_at, superseded_at)
    FROM public.website_email_consents
), recipients AS (
    SELECT email, min(requested_at) AS created_at, extract(epoch FROM max(changed_at))::text AS revision
    FROM activity
    GROUP BY email
), latest AS (
    SELECT DISTINCT ON (email, purpose)
        email, purpose, requested_at, confirmed_at, withdrawn_at, superseded_at, expires_at
    FROM public.website_email_consents
    ORDER BY email, purpose, requested_at DESC
)
SELECT r.email, r.created_at, r.revision,
    CASE
        WHEN w.email IS NOT NULL THEN to_jsonb(w) - 'email' - 'purpose'
        WHEN legacy.email IS NOT NULL THEN jsonb_build_object(
            'requested_at', coalesce(legacy.consent_at, legacy.created_at),
            'confirmed_at', legacy.confirmed_at,
            'withdrawn_at', legacy.withdrawn_at,
            'expires_at', legacy.confirmation_expires_at
        )
    END AS waitlist,
    to_jsonb(n) - 'email' - 'purpose' AS newsletter
FROM recipients r
LEFT JOIN latest w ON w.email = r.email AND w.purpose = 'waitlist'
LEFT JOIN latest n ON n.email = r.email AND n.purpose = 'newsletter'
LEFT JOIN public.waitlist_entries legacy ON legacy.email = r.email;

GRANT SELECT ON public.website_waitlist_admin_entries TO website_waitlist_view;

CREATE OR REPLACE FUNCTION public.delete_website_waitlist_entry(p_email text, p_revision text)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
    PERFORM pg_advisory_xact_lock(hashtextextended(p_email, 7301));
    IF NOT EXISTS (
        SELECT 1 FROM public.website_waitlist_admin_entries
        WHERE email = p_email AND revision = p_revision
    ) THEN
        RETURN false;
    END IF;
    DELETE FROM public.website_email_consents WHERE email = p_email;
    DELETE FROM public.waitlist_entries WHERE email = p_email;
    RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.confirm_website_email_consent(p_hash text, p_purposes text[], p_keep_newsletter boolean)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
    recipient text;
    ts timestamptz := statement_timestamp();
BEGIN
    IF p_keep_newsletter IS TRUE THEN
        RETURN public.confirm_website_email_consent(p_hash, p_purposes);
    END IF;
    IF p_keep_newsletter IS NULL OR p_purposes IS NULL
        OR p_purposes NOT IN (ARRAY['newsletter']::text[], ARRAY['waitlist', 'newsletter']::text[]) THEN
        RETURN false;
    END IF;

    SELECT email INTO recipient FROM public.website_email_consents
    WHERE confirmation_hash = p_hash LIMIT 1;
    IF recipient IS NULL THEN
        RETURN false;
    END IF;

    PERFORM pg_advisory_xact_lock(hashtextextended(recipient, 7301));
    -- The emailed set must still be intact and match the original link before applying an opt-out.
    IF p_purposes IS DISTINCT FROM (
        SELECT array_agg(purpose ORDER BY purpose DESC)
        FROM public.website_email_consents WHERE confirmation_hash = p_hash
    ) OR EXISTS (
        SELECT 1 FROM public.website_email_consents WHERE confirmation_hash = p_hash
        AND (confirmed_at IS NOT NULL OR withdrawn_at IS NOT NULL OR superseded_at IS NOT NULL OR expires_at <= ts)
    ) THEN
        RETURN false;
    END IF;

    UPDATE public.website_email_consents
    SET confirmed_at = CASE WHEN purpose = 'waitlist' THEN ts END,
        withdrawn_at = CASE WHEN purpose = 'newsletter' THEN ts END
    WHERE confirmation_hash = p_hash;
    IF 'waitlist' = ANY(p_purposes) THEN
        UPDATE public.waitlist_entries SET confirmed_at = ts WHERE email = recipient;
    END IF;
    RETURN true;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.delete_website_waitlist_entry(text, text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.confirm_website_email_consent(text, text[], boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.delete_website_waitlist_entry(text, text) TO website_waitlist_view;
GRANT EXECUTE ON FUNCTION public.confirm_website_email_consent(text, text[], boolean) TO website_waitlist_ingest;

COMMIT;
