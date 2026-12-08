import { createHash, timingSafeEqual } from "node:crypto";
import { waitlistAdminDatabase } from "../waitlist-database.ts";

const PAGE_SIZE = 50;
const headers = {
  "Cache-Control": "no-store",
  "Content-Type": "text/html; charset=utf-8",
  "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex, nofollow",
};

function authorized(authorization: string, username: string, password: string) {
  const expected = "Basic " + Buffer.from(`${username}:${password}`).toString("base64");
  const hash = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(hash(authorization), hash(expected));
}

function escapeHtml(text: string) {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

function timestamp(value: Date) {
  return value.toISOString().slice(0, 16).replace("T", " ");
}

export async function GET(request: Request) {
  const password = process.env.WAITLIST_ADMIN_PASSWORD;
  if (process.env.DATABASE_URL || !process.env.WAITLIST_ADMIN_DATABASE_URL || !password || password.length < 32) {
    return new Response("Not found", { status: 404, headers });
  }
  const username = process.env.WAITLIST_ADMIN_USER ?? "spitzli";
  if (!authorized(request.headers.get("authorization") ?? "", username, password)) {
    return new Response("Authentication required", {
      status: 401,
      headers: { ...headers, "WWW-Authenticate": 'Basic realm="Spitzli Waitlist", charset="UTF-8"' },
    });
  }

  const requestedPage = new URL(request.url).searchParams.get("page") ?? "1";
  if (!/^[1-9][0-9]{0,5}$/.test(requestedPage)) {
    return new Response("Invalid page", { status: 400, headers });
  }
  const page = Number(requestedPage);
  try {
    const { rows } = await waitlistAdminDatabase().query<{
      email: string;
      created_at: Date;
      confirmed_at: Date | null;
      withdrawn_at: Date | null;
    }>(
      `SELECT email, created_at, confirmed_at, withdrawn_at FROM public.waitlist_entries
       ORDER BY created_at DESC, email LIMIT $1 OFFSET $2`,
      [PAGE_SIZE + 1, (page - 1) * PAGE_SIZE],
    );
    const entries = rows.slice(0, PAGE_SIZE).map((entry) => `<tr>
      <td>${escapeHtml(entry.email)}</td><td>${timestamp(entry.created_at)}</td>
      <td>${entry.withdrawn_at ? "Widerrufen" : entry.confirmed_at ? timestamp(entry.confirmed_at) : "Ausstehend"}</td></tr>`).join("");
    return new Response(`<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Spitzli Cloud · Warteliste</title><style>
body{background:#101820;color:#eff4f4;font:1rem/1.5 system-ui,sans-serif;margin:0}
main{max-width:65rem;margin:auto;padding:2rem 1rem}
h1{font-size:clamp(2rem,6vw,3rem);margin:.5rem 0 1rem}
p{margin:.5rem 0;color:#aab8bf}a{color:#49ebcd}
table{width:100%;border-collapse:collapse;margin:1.5rem 0;text-align:left}
th,td{padding:.75rem .5rem;border-bottom:1px solid #35444b;overflow-wrap:anywhere}
nav{display:flex;gap:1.25rem}
</style></head><body><main>
<p>Spitzli Cloud</p><h1>Warteliste</h1>
<table><thead><tr><th>E-Mail</th><th>Anmeldung (UTC)</th><th>Status / Bestätigt (UTC)</th></tr></thead>
<tbody>${entries || '<tr><td colspan="3">Keine Einträge auf dieser Seite.</td></tr>'}</tbody></table>
<nav aria-label="Seiten">
${page > 1 ? `<a href="?page=${page - 1}">Zurück</a>` : ""}
${rows.length > PAGE_SIZE && page < 999999 ? `<a href="?page=${page + 1}">Weiter</a>` : ""}
</nav></main></body></html>`, { headers });
  } catch {
    return new Response("Warteliste vorübergehend nicht verfügbar", { status: 503, headers });
  }
}
