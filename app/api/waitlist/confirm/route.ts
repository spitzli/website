import { legacyPurposes, parseEmailPurposes } from "../../../email-consent.ts";
import { waitlistDatabase } from "../../../waitlist-database.ts";
import { hashWaitlistToken, readWaitlistJson } from "../../../waitlist-request.ts";

const headers = { "Cache-Control": "no-store" };

export async function POST(request: Request) {
  const origin = process.env.WEBSITE_ORIGIN;
  if (!origin) return Response.json({ confirmed: false }, { status: 503, headers });
  if (request.headers.get("origin") !== origin) return Response.json({ confirmed: false }, { status: 403, headers });
  const contentType = request.headers.get("content-type")?.split(";", 1)[0].trim();
  if (contentType !== "application/json") return Response.json({ confirmed: false }, { status: 415, headers });
  const input = await readWaitlistJson(request);
  const purposes = input?.purposes === undefined ? legacyPurposes : parseEmailPurposes(input.purposes);
  if (!purposes || typeof input?.token !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(input.token)) {
    return Response.json({ confirmed: false }, { status: 400, headers });
  }

  try {
    const { rows } = await waitlistDatabase().query<{ confirmed: boolean }>(
      "SELECT public.confirm_website_email_consent($1, $2) AS confirmed",
      [hashWaitlistToken(input.token), purposes],
    );
    const confirmed = rows[0]?.confirmed === true;
    return Response.json({ confirmed }, { status: confirmed ? 200 : 400, headers });
  } catch {
    return Response.json({ confirmed: false }, { status: 503, headers });
  }
}
