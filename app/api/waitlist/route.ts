import { randomBytes, randomUUID } from "node:crypto";
import { waitlistDatabase } from "../../waitlist-database.ts";
import { sendWaitlistConfirmation, waitlistMailConfigured } from "../../waitlist-mail.ts";
import type { EmailPurpose, EmailPurposeLinks } from "../../email-consent.ts";
import { hashWaitlistToken, readWaitlistJson } from "../../waitlist-request.ts";

const EMAIL = /^[a-z0-9.!#$%&'*+\/=?^_`{|}~-]{1,64}@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

export async function POST(request: Request) {
  const requestId = randomUUID();
  function reply(status: number) {
    console.info(JSON.stringify({ event: "waitlist.request", requestId, status }));
    return Response.json(status === 202 ? { accepted: true } : { error: "waitlist_request_failed" }, {
      status,
      headers: { "Cache-Control": "no-store", "X-Request-ID": requestId },
    });
  }

  const origin = process.env.WEBSITE_ORIGIN;
  if (!origin) return reply(503);
  if (request.headers.get("origin") !== origin) return reply(403);
  const contentType = request.headers.get("content-type")?.split(";", 1)[0].trim();
  if (contentType !== "application/json") return reply(415);
  const input = await readWaitlistJson(request);
  if (typeof input?.email !== "string" || typeof input.privacyAccepted !== "boolean" || input.company !== ""
    || (input.newsletterAccepted !== undefined && typeof input.newsletterAccepted !== "boolean")
    || !(input.privacyAccepted || input.newsletterAccepted === true)) {
    return reply(400);
  }
  const email = input.email.trim().toLowerCase();
  if (email.length > 254 || !EMAIL.test(email)) return reply(400);
  const locale = input.locale === "de" ? "de" : "en";
  if (!waitlistMailConfigured()) return reply(503);

  try {
    const token = randomBytes(32).toString("base64url");
    const withdrawalTokens = {
      waitlist: randomBytes(32).toString("base64url"),
      newsletter: randomBytes(32).toString("base64url"),
    };
    const { rows } = await waitlistDatabase().query<{ purposes: EmailPurpose[] }>(
      "SELECT public.request_website_email_confirmation($1, $2, $3, $4, $5, $6, $7) AS purposes",
      [email, hashWaitlistToken(token), locale, input.privacyAccepted, input.newsletterAccepted === true,
        hashWaitlistToken(withdrawalTokens.waitlist), hashWaitlistToken(withdrawalTokens.newsletter)],
    );
    const purposes = rows[0]?.purposes;
    if (purposes?.length) {
      const confirmationUrl = new URL("/waitlist/confirm", origin);
      confirmationUrl.hash = new URLSearchParams({ token, purposes: purposes.join(",") }).toString();
      const withdrawalUrls: EmailPurposeLinks = {};
      for (const purpose of purposes) {
        const url = new URL("/waitlist/withdraw", origin);
        url.hash = new URLSearchParams({ token: withdrawalTokens[purpose], purpose }).toString();
        withdrawalUrls[purpose] = url.href;
      }
      await sendWaitlistConfirmation(email, confirmationUrl.href, locale, purposes, withdrawalUrls);
    }
    return reply(202);
  } catch (error) {
    return reply(error && typeof error === "object" && "code" in error && error.code === "P0429" ? 429 : 503);
  }
}
