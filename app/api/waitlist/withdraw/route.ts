import { isEmailPurpose } from "../../../email-consent.ts";
import { waitlistDatabase } from "../../../waitlist-database.ts";
import { hashWaitlistToken, readWaitlistJson } from "../../../waitlist-request.ts";

export async function POST(request: Request) {
  function reply(status: number) {
    return Response.json({ withdrawn: status === 200 }, { status, headers: { "Cache-Control": "no-store" } });
  }
  const origin = process.env.WEBSITE_ORIGIN;
  if (!origin) return reply(503);
  if (request.headers.get("origin") !== origin) return reply(403);
  if (request.headers.get("content-type")?.split(";", 1)[0].trim() !== "application/json") return reply(415);
  const input = await readWaitlistJson(request);
  if (!isEmailPurpose(input?.purpose) || typeof input?.token !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(input.token)) {
    return reply(400);
  }

  try {
    const { rows } = await waitlistDatabase().query<{ withdrawn: boolean }>(
      "SELECT public.withdraw_website_email_consent($1, $2) AS withdrawn",
      [hashWaitlistToken(input.token), input.purpose],
    );
    return reply(rows[0]?.withdrawn === true ? 200 : 400);
  } catch {
    return reply(503);
  }
}
