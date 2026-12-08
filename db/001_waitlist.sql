BEGIN;

CREATE TABLE IF NOT EXISTS public.waitlist_entries (
    email text PRIMARY KEY CHECK (email = lower(btrim(email)) AND length(email) BETWEEN 1 AND 254),
    privacy_accepted boolean NOT NULL CHECK (privacy_accepted),
    created_at timestamptz NOT NULL DEFAULT now()
);

GRANT INSERT ON public.waitlist_entries TO website_waitlist_ingest;

COMMIT;
