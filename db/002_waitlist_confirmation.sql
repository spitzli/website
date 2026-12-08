BEGIN;

ALTER TABLE public.waitlist_entries
    ADD COLUMN IF NOT EXISTS consent_version text,
    ADD COLUMN IF NOT EXISTS consent_at timestamptz,
    ADD COLUMN IF NOT EXISTS confirmation_requested_at timestamptz,
    ADD COLUMN IF NOT EXISTS confirmation_token_hash text,
    ADD COLUMN IF NOT EXISTS confirmation_expires_at timestamptz,
    ADD COLUMN IF NOT EXISTS confirmed_at timestamptz;

CREATE UNIQUE INDEX IF NOT EXISTS waitlist_confirmation_token_unique
    ON public.waitlist_entries (confirmation_token_hash)
    WHERE confirmation_token_hash IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.waitlist_mail_budget (
    singleton boolean PRIMARY KEY CHECK (singleton),
    window_start timestamptz NOT NULL,
    requests integer NOT NULL CHECK (requests > 0)
);

CREATE OR REPLACE FUNCTION public.request_waitlist_confirmation(
    p_email text,
    p_hash text,
    p_consent_version text
) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
    IF p_hash IS NULL OR p_hash !~ '^[0-9a-f]{64}$'
        OR p_consent_version IS NULL OR p_consent_version NOT IN (
            'website-early-access-v1.de', 'website-early-access-v1.en'
        ) THEN
        RAISE EXCEPTION 'Invalid waitlist confirmation request';
    END IF;

    INSERT INTO public.waitlist_entries AS entry (
        email, privacy_accepted, consent_version, consent_at,
        confirmation_requested_at, confirmation_token_hash, confirmation_expires_at
    )
    VALUES (
        p_email, true, p_consent_version, statement_timestamp(),
        statement_timestamp(), p_hash, statement_timestamp() + interval '24 hours'
    )
    ON CONFLICT (email) DO UPDATE SET
        consent_version = EXCLUDED.consent_version,
        consent_at = EXCLUDED.consent_at,
        confirmation_requested_at = EXCLUDED.confirmation_requested_at,
        confirmation_token_hash = EXCLUDED.confirmation_token_hash,
        confirmation_expires_at = EXCLUDED.confirmation_expires_at
    WHERE entry.confirmed_at IS NULL
      AND (entry.confirmation_requested_at IS NULL
           OR entry.confirmation_requested_at <= statement_timestamp() - interval '15 minutes');

    IF NOT FOUND THEN
        RETURN false;
    END IF;

    INSERT INTO public.waitlist_mail_budget AS budget (singleton, window_start, requests)
    VALUES (true, statement_timestamp(), 1)
    ON CONFLICT (singleton) DO UPDATE SET
        window_start = CASE
            WHEN budget.window_start <= statement_timestamp() - interval '1 hour' THEN statement_timestamp()
            ELSE budget.window_start
        END,
        requests = CASE
            WHEN budget.window_start <= statement_timestamp() - interval '1 hour' THEN 1
            ELSE budget.requests + 1
        END
    WHERE budget.window_start <= statement_timestamp() - interval '1 hour' OR budget.requests < 120;

    IF NOT FOUND THEN
        RAISE SQLSTATE 'P0429' USING MESSAGE = 'Waitlist mail limit reached';
    END IF;

    RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.confirm_waitlist_entry(p_hash text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
    UPDATE public.waitlist_entries
    SET confirmed_at = statement_timestamp(),
        confirmation_token_hash = NULL,
        confirmation_expires_at = NULL
    WHERE confirmation_token_hash = p_hash
      AND confirmation_expires_at > statement_timestamp()
      AND confirmed_at IS NULL;
    RETURN FOUND;
END;
$$;

REVOKE INSERT ON public.waitlist_entries FROM website_waitlist_ingest;
REVOKE EXECUTE ON FUNCTION public.request_waitlist_confirmation(text, text, text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.confirm_waitlist_entry(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.request_waitlist_confirmation(text, text, text) TO website_waitlist_ingest;
GRANT EXECUTE ON FUNCTION public.confirm_waitlist_entry(text) TO website_waitlist_ingest;
GRANT SELECT (email, created_at, confirmed_at) ON public.waitlist_entries TO website_waitlist_view;

COMMIT;
