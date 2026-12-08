# Spitzli Cloud website

A React and Tailwind landing page built with vinext. The design follows the
[Spitzli Cloud brand guide](https://www.figma.com/design/8XTLjRJsGG2KhIGbWvJiOa/Spitzli-Cloud--Copy-?node-id=3-2).
The website saves its own early access waitlist in a dedicated PostgreSQL database.

## Develop

Use Node 24 and run `npm ci`. On a local PostgreSQL instance, create the
database and the application login as a PostgreSQL administrator:

```sh
createdb spitzli_website_dev
psql -d spitzli_website_dev -v ON_ERROR_STOP=1 -c 'CREATE ROLE website_waitlist_ingest LOGIN'
psql -d spitzli_website_dev -c '\password website_waitlist_ingest'
psql -d spitzli_website_dev -v ON_ERROR_STOP=1 -f db/001_waitlist.sql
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

## Deploy

Build the Dockerfile and deploy its digest as an HTTP application. The
container runs as UID 65532, listens on `0.0.0.0:8080` and serves `GET /ready`.
It can run with a read-only root filesystem. Readiness requires a configured
`WEBSITE_ORIGIN`, a reachable database and the runtime role's INSERT privilege
on `public.waitlist_entries`. Apply `db/001_waitlist.sql` as a database operator
after provisioning the runtime role.

Set these runtime variables:

- `WEBSITE_ORIGIN` is the canonical public HTTPS origin without a trailing slash.
  Use `https://spitzli.cloud` in production.
- `DATABASE_URL` is the connection string for the dedicated website PostgreSQL
  database. Use TLS with full certificate and hostname verification in production
  (`sslmode=verify-full`). Provide the connection string as a runtime secret.

The form sends JSON to same-origin `POST /api/waitlist` with `email`,
`privacyAccepted: true`, and an empty `company` honeypot. The form confirms
signup when the endpoint returns `202 {"accepted":true}`.

The website selects a language from `Accept-Language` by default, with English
as fallback. The language switcher lets visitors override or reset that preference.
