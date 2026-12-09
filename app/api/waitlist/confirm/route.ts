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
  const newsletterAccepted = input?.newsletterAccepted === undefined ? true : input.newsletterAccepted;
  if (!purposes || typeof input?.token !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(input.token)
      || typeof newsletterAccepted !== "boolean" || (!newsletterAccepted && !purposes.includes("newsletter"))) {
    return Response.json({ confirmed: false }, { status: 400, headers });
  }

  try {
    const { rows } = await waitlistDatabase().query<{ confirmed: boolean }>(
      "SELECT public.confirm_website_email_consent($1, $2, $3) AS confirmed",
      [hashWaitlistToken(input.token), purposes, newsletterAccepted],
    );
    const confirmed = rows[0]?.confirmed === true;
    if (confirmed && !newsletterAccepted && !purposes.includes("waitlist")) {
      return Response.json({ confirmed: false, cancelled: true }, { headers });
    }
    return Response.json({ confirmed }, { status: confirmed ? 200 : 400, headers });
  } catch {
    return Response.json({ confirmed: false }, { status: 503, headers });
  }
}
