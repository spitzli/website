# Spitzli Cloud website

A React and Tailwind landing page built with vinext. The design follows the
[Spitzli Cloud brand guide](https://www.figma.com/design/8XTLjRJsGG2KhIGbWvJiOa/Spitzli-Cloud--Copy-?node-id=3-2).
The launch site uses the existing Spitzli Cloud access request and operator
review workflow.

## Develop

Use Node 24 and run `npm ci`, then `npm run dev`. Use `npm run check`,
`npm test` and `npm run build` to validate changes. The test uses a local
intake fixture.

## Deploy

Build the Dockerfile and deploy its digest as an HTTP application. The
container runs as UID 65532, listens on `0.0.0.0:8080` and serves `GET /ready`.
It can run with a read-only root filesystem. Build output includes the static
assets and server runtime.

The waitlist section links to the existing public Console form by default.
Set `WEBSITE_ORIGIN=https://spitzli.cloud` behind the production HTTPS proxy so
language preference changes validate the browser's origin. The default language
comes from `Accept-Language`, with English as fallback. A selection in the language
switcher overrides the browser until reset.

To enable the inline form, set both environment variables on the runtime:

- `WEBSITE_ORIGIN` is the canonical public HTTPS origin, without a trailing slash.
- `WAITLIST_ENDPOINT` is the approved Core intake URL, with HTTPS for production.
  It must accept the website origin and a JSON object with `email` and
  `privacyAccepted: true`, and return `202 {"accepted":true}` after storing the
  request. The current public Console endpoint accepts its own origin.

The website forwards only the intake fields and the validated website origin.
Keep deduplication, persistence, limits and operator review in Core.
The website logs a request ID, status and upstream request ID when available.
