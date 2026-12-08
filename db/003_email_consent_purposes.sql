BEGIN;

ALTER TABLE public.waitlist_entries ADD COLUMN IF NOT EXISTS withdrawn_at timestamptz;
GRANT SELECT (withdrawn_at) ON public.waitlist_entries TO website_waitlist_view;

CREATE TABLE IF NOT EXISTS public.website_email_consents (
    email text NOT NULL CHECK (email = lower(btrim(email)) AND length(email) BETWEEN 1 AND 254),
    purpose text NOT NULL CHECK (purpose IN ('waitlist', 'newsletter')),
    version text NOT NULL,
    requested_at timestamptz NOT NULL,
    confirmed_at timestamptz,
    withdrawn_at timestamptz,
    superseded_at timestamptz,
    expires_at timestamptz NOT NULL,
    confirmation_hash text NOT NULL CHECK (confirmation_hash ~ '^[0-9a-f]{64}$'),
    withdrawal_hash text NOT NULL UNIQUE CHECK (withdrawal_hash ~ '^[0-9a-f]{64}$'),
    PRIMARY KEY (confirmation_hash, purpose)
);

CREATE INDEX IF NOT EXISTS website_email_consents_recipient
    ON public.website_email_consents (email, requested_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS website_email_consents_active
    ON public.website_email_consents (email, purpose)
    WHERE confirmed_at IS NOT NULL AND withdrawn_at IS NULL;

CREATE OR REPLACE FUNCTION public.request_website_email_confirmation(
    p_email text,
    p_hash text,
    p_locale text,
    p_waitlist boolean,
    p_newsletter boolean,
    p_waitlist_withdrawal text,
    p_newsletter_withdrawal text
) RETURNS text[]
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
    requested text[] := ARRAY[]::text[];
    ts timestamptz := statement_timestamp();
BEGIN
    IF p_email IS NULL OR p_email <> lower(btrim(p_email)) OR length(p_email) NOT BETWEEN 1 AND 254
        OR p_locale IS NULL OR p_locale NOT IN ('de', 'en')
        OR p_hash IS NULL OR p_hash !~ '^[0-9a-f]{64}$'
        OR p_waitlist IS NULL OR p_newsletter IS NULL OR NOT (p_waitlist OR p_newsletter)
        OR p_waitlist_withdrawal IS NULL OR p_waitlist_withdrawal !~ '^[0-9a-f]{64}$'
        OR p_newsletter_withdrawal IS NULL OR p_newsletter_withdrawal !~ '^[0-9a-f]{64}$' THEN
        RAISE EXCEPTION 'Invalid website email consent request';
    END IF;

    PERFORM pg_advisory_xact_lock(hashtextextended(p_email, 7301));
    IF EXISTS (
        SELECT 1 FROM public.website_email_consents
        WHERE email = p_email AND requested_at > ts - interval '15 minutes'
    ) OR EXISTS (
        SELECT 1 FROM public.waitlist_entries
        WHERE email = p_email AND confirmation_token_hash IS NOT NULL
          AND confirmation_requested_at > ts - interval '15 minutes'
    ) THEN
        RETURN requested;
    END IF;

    IF p_waitlist AND NOT EXISTS (
        SELECT 1 FROM public.waitlist_entries
        WHERE email = p_email AND confirmed_at IS NOT NULL AND withdrawn_at IS NULL
    ) THEN
        requested := array_append(requested, 'waitlist');
    END IF;

    IF p_newsletter AND NOT EXISTS (
        SELECT 1 FROM public.website_email_consents
        WHERE email = p_email AND purpose = 'newsletter'
          AND confirmed_at IS NOT NULL AND withdrawn_at IS NULL
    ) THEN
        requested := array_append(requested, 'newsletter');
    END IF;

    IF cardinality(requested) = 0 THEN
        RETURN requested;
    END IF;

    INSERT INTO public.waitlist_mail_budget AS budget (singleton, window_start, requests)
    VALUES (true, ts, 1)
    ON CONFLICT (singleton) DO UPDATE SET
        window_start = CASE WHEN budget.window_start <= ts - interval '1 hour' THEN ts ELSE budget.window_start END,
        requests = CASE WHEN budget.window_start <= ts - interval '1 hour' THEN 1 ELSE budget.requests + 1 END
    WHERE budget.window_start <= ts - interval '1 hour' OR budget.requests < 120;
    IF NOT FOUND THEN
        RAISE SQLSTATE 'P0429' USING MESSAGE = 'Waitlist mail limit reached';
    END IF;

    UPDATE public.website_email_consents SET superseded_at = ts
    WHERE email = p_email AND confirmed_at IS NULL AND withdrawn_at IS NULL AND superseded_at IS NULL;

    INSERT INTO public.website_email_consents (
        email, purpose, version, requested_at, expires_at, confirmation_hash, withdrawal_hash
    )
    SELECT p_email, purpose,
        CASE purpose
            WHEN 'waitlist' THEN 'website-early-access-v2.' || p_locale
            ELSE 'website-newsletter-v1.' || p_locale
        END,
        ts, ts + interval '24 hours', p_hash,
        CASE purpose WHEN 'waitlist' THEN p_waitlist_withdrawal ELSE p_newsletter_withdrawal END
    FROM unnest(requested) AS selected(purpose);

    IF 'waitlist' = ANY(requested) THEN
        INSERT INTO public.waitlist_entries (email, privacy_accepted, consent_version, consent_at, confirmation_requested_at)
        VALUES (p_email, true, 'website-early-access-v2.' || p_locale, ts, ts)
        ON CONFLICT (email) DO UPDATE SET
            consent_version = EXCLUDED.consent_version, consent_at = EXCLUDED.consent_at,
            confirmation_requested_at = EXCLUDED.confirmation_requested_at,
            confirmation_token_hash = NULL, confirmation_expires_at = NULL,
            confirmed_at = NULL, withdrawn_at = NULL;
    END IF;

    RETURN requested;
END;
$$;

CREATE OR REPLACE FUNCTION public.confirm_website_email_consent(p_hash text, p_purposes text[])
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
    recipient text;
    requested text[];
    ts timestamptz := statement_timestamp();
BEGIN
    SELECT email INTO recipient FROM public.website_email_consents
    WHERE confirmation_hash = p_hash LIMIT 1;

    IF recipient IS NULL THEN
        IF p_purposes IS DISTINCT FROM ARRAY['waitlist']::text[] THEN
            RETURN false;
        END IF;
        SELECT email INTO recipient FROM public.waitlist_entries WHERE confirmation_token_hash = p_hash;
        IF recipient IS NULL THEN
            RETURN false;
        END IF;
        PERFORM pg_advisory_xact_lock(hashtextextended(recipient, 7301));
        IF NOT EXISTS (
            SELECT 1 FROM public.waitlist_entries
            WHERE email = recipient AND confirmation_token_hash = p_hash AND withdrawn_at IS NULL
        ) THEN
            RETURN false;
        END IF;
        RETURN public.confirm_waitlist_entry(p_hash);
    END IF;

    PERFORM pg_advisory_xact_lock(hashtextextended(recipient, 7301));
    SELECT array_agg(purpose ORDER BY purpose DESC) INTO requested FROM public.website_email_consents
    WHERE confirmation_hash = p_hash AND confirmed_at IS NULL AND withdrawn_at IS NULL
      AND superseded_at IS NULL AND expires_at > ts;

    -- Match the complete emailed set as well as the live rows. A revoked or
    -- tampered purpose must never turn a two-purpose link into a one-purpose one.
    IF requested IS NULL OR requested IS DISTINCT FROM p_purposes OR requested IS DISTINCT FROM (
        SELECT array_agg(purpose ORDER BY purpose DESC)
        FROM public.website_email_consents WHERE confirmation_hash = p_hash
    ) THEN
        RETURN false;
    END IF;

    UPDATE public.website_email_consents SET confirmed_at = ts WHERE confirmation_hash = p_hash;
    IF 'waitlist' = ANY(requested) THEN
        UPDATE public.waitlist_entries SET confirmed_at = ts WHERE email = recipient;
    END IF;
    RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.withdraw_website_email_consent(p_hash text, p_purpose text)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
    recipient text;
    ts timestamptz := statement_timestamp();
BEGIN
    SELECT email INTO recipient FROM public.website_email_consents
    WHERE withdrawal_hash = p_hash AND purpose = p_purpose;
    IF recipient IS NULL THEN
        RETURN false;
    END IF;

    PERFORM pg_advisory_xact_lock(hashtextextended(recipient, 7301));
    UPDATE public.website_email_consents SET withdrawn_at = ts
    WHERE withdrawal_hash = p_hash AND purpose = p_purpose
      AND withdrawn_at IS NULL AND superseded_at IS NULL
      AND (confirmed_at IS NOT NULL OR expires_at > ts);
    IF NOT FOUND THEN
        RETURN EXISTS (
            SELECT 1 FROM public.website_email_consents
            WHERE withdrawal_hash = p_hash AND purpose = p_purpose AND withdrawn_at IS NOT NULL
        );
    END IF;
    IF p_purpose = 'waitlist' THEN
        UPDATE public.waitlist_entries SET withdrawn_at = ts WHERE email = recipient;
    END IF;
    RETURN true;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.request_website_email_confirmation(text,text,text,boolean,boolean,text,text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.confirm_website_email_consent(text,text[]) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.withdraw_website_email_consent(text,text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.request_waitlist_confirmation(text,text,text) FROM website_waitlist_ingest;
REVOKE EXECUTE ON FUNCTION public.confirm_waitlist_entry(text) FROM website_waitlist_ingest;
GRANT EXECUTE ON FUNCTION public.request_website_email_confirmation(text,text,text,boolean,boolean,text,text) TO website_waitlist_ingest;
GRANT EXECUTE ON FUNCTION public.confirm_website_email_consent(text,text[]) TO website_waitlist_ingest;
GRANT EXECUTE ON FUNCTION public.withdraw_website_email_consent(text,text) TO website_waitlist_ingest;

COMMIT;
