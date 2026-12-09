# Spitzli Cloud website

A React and Tailwind landing page built with vinext. The design follows the
[Spitzli Cloud brand guide](https://www.figma.com/design/8XTLjRJsGG2KhIGbWvJiOa/Spitzli-Cloud--Copy-?node-id=3-2).
The website saves its own early access waitlist in a dedicated PostgreSQL database
and verifies signups by email.

## Develop

Use Node 24 and run `npm ci`. On a local PostgreSQL instance, create the
database and the application login as a PostgreSQL administrator:

```sh
createdb spitzli_website_dev
psql -d spitzli_website_dev -v ON_ERROR_STOP=1 -c 'CREATE ROLE website_waitlist_ingest LOGIN'
psql -d spitzli_website_dev -v ON_ERROR_STOP=1 -c 'CREATE ROLE website_waitlist_view LOGIN'
psql -d spitzli_website_dev -c '\password website_waitlist_ingest'
psql -d spitzli_website_dev -c '\password website_waitlist_view'
psql -d spitzli_website_dev -v ON_ERROR_STOP=1 -f db/001_waitlist.sql
psql -d spitzli_website_dev -v ON_ERROR_STOP=1 -f db/002_waitlist_confirmation.sql
psql -d spitzli_website_dev -v ON_ERROR_STOP=1 -f db/003_email_consent_purposes.sql
psql -d spitzli_website_dev -v ON_ERROR_STOP=1 -f db/004_waitlist_admin_choices.sql
```

Set `DATABASE_URL` to the connection string for `website_waitlist_ingest`.
Replace `URL_ENCODED_PASSWORD` with the URL-encoded local password, then start
the server and open the exact origin configured below.

```sh
export DATABASE_URL='postgresql://website_waitlist_ingest:URL_ENCODED_PASSWORD@127.0.0.1:5432/spitzli_website_dev'
export WEBSITE_ORIGIN='http://127.0.0.1:5173'
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Use `npm run check`, `npm test` and `npm run build` to validate changes.
Set `WAITLIST_TEST_DATABASE_URL` to the runtime role's connection string on a
disposable database to exercise persistence and confirmation. For local mail
delivery, set `WAITLIST_SMTP_HOST` and `WAITLIST_SMTP_PORT` to a test SMTP
sink with authenticated STARTTLS and trust its test CA.
Also set `WAITLIST_TEST_ADMIN_DATABASE_URL` with the admin role to test
the consent overview and authenticated deletion on that disposable database.

## Deploy

Build the Dockerfile and deploy its digest as an HTTP application. The
container runs as UID 65532, listens on `0.0.0.0:8080` and serves `GET /ready`.
It can run with a read-only root filesystem. Apply migrations 001–004 in order as
the database owner after provisioning both roles. Public readiness checks the
origin, mail configuration and permission to execute the signup, confirmation and withdrawal SQL functions.
Readiness does not contact the SMTP relay.

Set these runtime variables:

- `WEBSITE_ORIGIN` is the canonical public HTTPS origin without a trailing slash.
  Use `https://spitzli.cloud` in production.
- `DATABASE_URL` is the connection string for the dedicated website PostgreSQL
  database. Use TLS with full certificate and hostname verification in production
  (`sslmode=verify-full`). Provide the connection string as a runtime secret.
- `WAITLIST_SMTP_USER`, `WAITLIST_SMTP_PASSWORD` and `WAITLIST_SMTP_FROM`
  configure the dedicated turboSMTP account and verified sender. The default
  relay is `pro.eu.turbo-smtp.com:587` with required STARTTLS. Disable click
  tracking for these confirmation messages.

The form sends JSON to same-origin `POST /api/waitlist` with `email`,
`privacyAccepted` (the one-time waitlist notification), `newsletterAccepted`
(product news), an empty `company` honeypot and `locale` (`de` or `en`).
Either purpose can be selected on its own. A `202` prompts the visitor to
check their inbox. The confirmation link lasts 24 hours and carries the
selected purposes in the fragment. The page lists those purposes and posts
only on a click. The database checks that the original purposes match the
email. The visitor can deselect the newsletter before confirming. For a
newsletter-only link, deselecting it cancels that signup. A duplicate request
within 15 minutes does not send another email.

Migration 003 keeps independent consent records in
`public.website_email_consents` and leaves older entries in their existing
waitlist state. A newsletter-only request does not create a waitlist entry.
Each purpose has a separate withdrawal link in the confirmation email. The
withdrawal page posts only on a click, and a newsletter withdrawal leaves
the waitlist untouched. The public runtime calls security-definer functions
and has no direct access to either table.

Migration 003 replaces the runtime function grants from migration 002.
Use a release with a compatible schema for application rollback. Older
unexpired DOI links still confirm only the waitlist purpose.

## Private admin

Run the same image separately behind the private operator gateway. Set
`WAITLIST_ADMIN_DATABASE_URL` to the viewer role's verified TLS connection
string and `WAITLIST_ADMIN_PASSWORD` to a random secret of at least 32
characters. `WAITLIST_ADMIN_USER` defaults to `spitzli`. The HTTPS admin
page at `/admin` shows selected, confirmed and withdrawn purposes separately.
Confirmed deletion removes the waitlist entry and all of the address's consent
records. The admin role can execute that narrowly scoped deletion function
and read the admin view. Keep the public runtime's `DATABASE_URL` and SMTP
credentials out of the admin deployment.

The website selects a language from `Accept-Language` by default, with English
as fallback. The language switcher highlights the active language and lets visitors
choose German or English.
