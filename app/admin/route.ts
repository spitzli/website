import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { waitlistAdminDatabase } from "../waitlist-database.ts";
import { readWaitlistBody } from "../waitlist-request.ts";

const PAGE_SIZE = 50;
const DELETE_TOKEN_TTL = 15 * 60 * 1000;
const headers = {
  "Cache-Control": "no-store",
  "Content-Type": "text/html; charset=utf-8",
  "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex, nofollow",
};

type Consent = {
  requested_at: string;
  confirmed_at: string | null;
  withdrawn_at: string | null;
  superseded_at?: string | null;
  expires_at: string | null;
};

type Entry = {
  email: string;
  created_at: Date;
  revision: string;
  waitlist: Consent | null;
  newsletter: Consent | null;
};

function matchesSecret(provided: string, expected: string) {
  const hash = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(hash(provided), hash(expected));
}

function authorize(request: Request): string | Response {
  const password = process.env.WAITLIST_ADMIN_PASSWORD;
  if (process.env.DATABASE_URL || !process.env.WAITLIST_ADMIN_DATABASE_URL || !password || password.length < 32) {
    return new Response("Not found", { status: 404, headers });
  }
  const username = process.env.WAITLIST_ADMIN_USER ?? "spitzli";
  const expected = "Basic " + Buffer.from(`${username}:${password}`).toString("base64");
  if (!matchesSecret(request.headers.get("authorization") ?? "", expected)) {
    return new Response("Authentication required", {
      status: 401,
      headers: { ...headers, "WWW-Authenticate": 'Basic realm="Spitzli Waitlist", charset="UTF-8"' },
    });
  }
  return password;
}

function deletionSignature(password: string, email: string, revision: string, expires: number) {
  return createHmac("sha256", password)
    .update(JSON.stringify(["waitlist-admin/delete", email, revision, expires]))
    .digest("hex");
}

function escapeHtml(text: string) {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

function timestamp(value: Date | string) {
  const date = typeof value === "string" ? new Date(value) : value;
  return date.toISOString().slice(0, 16).replace("T", " ");
}

function consentStatus(consent: Consent | null) {
  if (!consent) return "—";

  let status = "Ausstehend";
  if (consent.confirmed_at) status = `Bestätigt ${timestamp(consent.confirmed_at)}`;
  if (consent.withdrawn_at) {
    status = consent.confirmed_at
      ? `${status} · Widerrufen ${timestamp(consent.withdrawn_at)}`
      : `Abgewählt ${timestamp(consent.withdrawn_at)}`;
  } else if (consent.superseded_at) {
    status = "Ersetzt";
  } else if (!consent.confirmed_at && consent.expires_at && Date.parse(consent.expires_at) <= Date.now()) {
    status = "Abgelaufen";
  }
  return `Ausgewählt ${timestamp(consent.requested_at)}<br><small>${status}</small>`;
}

export async function GET(request: Request) {
  const password = authorize(request);
  if (password instanceof Response) return password;

  const url = new URL(request.url);
  const requestedPage = url.searchParams.get("page") ?? "1";
  if (!/^[1-9][0-9]{0,5}$/.test(requestedPage)) {
    return new Response("Invalid page", { status: 400, headers });
  }
  const page = Number(requestedPage);
  try {
    const { rows } = await waitlistAdminDatabase().query<Entry>(
      `SELECT email, created_at, revision, waitlist, newsletter FROM public.website_waitlist_admin_entries
       ORDER BY created_at DESC, email LIMIT $1 OFFSET $2`,
      [PAGE_SIZE + 1, (page - 1) * PAGE_SIZE],
    );
    const expires = Date.now() + DELETE_TOKEN_TTL;
    const entries = rows.slice(0, PAGE_SIZE).map((entry) => `<tr>
      <td>${escapeHtml(entry.email)}</td><td>${timestamp(entry.created_at)}</td>
      <td>${consentStatus(entry.waitlist)}</td><td>${consentStatus(entry.newsletter)}</td>
      <td><details><summary>Löschen</summary>
        <form method="post" action="/admin">
          <input type="hidden" name="email" value="${escapeHtml(entry.email)}">
          <input type="hidden" name="revision" value="${escapeHtml(entry.revision)}">
          <input type="hidden" name="expires" value="${expires}">
          <input type="hidden" name="signature" value="${deletionSignature(password, entry.email, entry.revision, expires)}">
          <label><input type="checkbox" name="confirm" value="yes" required> Beide Einwilligungen und den Eintrag löschen</label>
          <button type="submit">Endgültig löschen</button>
        </form>
      </details></td></tr>`).join("");
    return new Response(`<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Spitzli Cloud · Warteliste</title><style>
body{background:#101820;color:#eff4f4;color-scheme:dark;font:1rem/1.5 system-ui,sans-serif;margin:0}
main{max-width:76rem;margin:auto;padding:2rem 1rem}
h1{font-size:clamp(2rem,6vw,3rem);margin:.5rem 0 1rem}
p,small{color:#aab8bf}p{margin:.5rem 0}a{color:#49ebcd}
table{width:100%;border-collapse:collapse;margin:1.5rem 0;text-align:left}
th,td{padding:.75rem .5rem;border-bottom:1px solid #35444b;overflow-wrap:anywhere;vertical-align:top}
nav{display:flex;gap:1.25rem}
details form{display:grid;gap:.5rem;max-width:14rem;margin-top:.5rem}
summary,button{cursor:pointer}
button{color:#fff;background:#a33247;border:0;border-radius:.3rem;padding:.4rem .65rem}
</style></head><body><main>
<p>Spitzli Cloud</p><h1>Warteliste und Newsletter</h1>
${url.searchParams.get("deleted") === "1" ? '<p role="status">Eintrag und Einwilligungen gelöscht.</p>' : ''}
<table><thead><tr><th>E-Mail</th><th>Anmeldung (UTC)</th><th>Warteliste (UTC)</th><th>Newsletter (UTC)</th><th>Aktion</th></tr></thead>
<tbody>${entries || '<tr><td colspan="5">Keine Einträge auf dieser Seite.</td></tr>'}</tbody></table>
<nav aria-label="Seiten">
${page > 1 ? `<a href="?page=${page - 1}">Zurück</a>` : ""}
${rows.length > PAGE_SIZE && page < 999999 ? `<a href="?page=${page + 1}">Weiter</a>` : ""}
</nav></main></body></html>`, { headers });
  } catch {
    return new Response("Warteliste vorübergehend nicht verfügbar", { status: 503, headers });
  }
}

export async function POST(request: Request) {
  const password = authorize(request);
  if (password instanceof Response) return password;
  if (request.headers.get("content-type")?.split(";", 1)[0].trim() !== "application/x-www-form-urlencoded") {
    return new Response("Unsupported media type", { status: 415, headers });
  }

  const body = await readWaitlistBody(request);
  const fields = new URLSearchParams(body ?? "");
  const email = fields.get("email");
  const revision = fields.get("revision");
  const signature = fields.get("signature");
  const expires = Number(fields.get("expires"));
  if (!email || !revision || !signature || fields.get("confirm") !== "yes" ||
      !Number.isSafeInteger(expires) || expires <= Date.now() ||
      !matchesSecret(signature, deletionSignature(password, email, revision, expires))) {
    return new Response("Bestätige die Löschung über eine frisch geladene Admin-Seite.", { status: 403, headers });
  }

  try {
    const { rows } = await waitlistAdminDatabase().query<{ deleted: boolean }>(
      "SELECT public.delete_website_waitlist_entry($1, $2) AS deleted",
      [email, revision],
    );
    if (rows[0]?.deleted !== true) {
      return new Response("Der Eintrag hat sich geändert. Lade die Admin-Seite neu.", { status: 409, headers });
    }
    return new Response(null, { status: 303, headers: { ...headers, Location: "/admin?deleted=1" } });
  } catch {
    return new Response("Die Löschung ist vorübergehend nicht verfügbar.", { status: 503, headers });
  }
}
