import { randomUUID } from "node:crypto";
import { waitlistDatabase } from "../../waitlist-database.ts";

const MAX_BODY_BYTES = 2048;
const EMAIL = /^[^@\s]+@[^@\s.]+(?:\.[^@\s.]+)+$/;

async function readInput(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return null;

  const buffer = new Uint8Array(MAX_BODY_BYTES);
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (length + value.byteLength > buffer.byteLength) {
        void reader.cancel().catch(() => {});
        return null;
      }
      buffer.set(value, length);
      length += value.byteLength;
    }
    const input = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(buffer.subarray(0, length)));
    if (typeof input?.email !== "string" || input.privacyAccepted !== true || input.company !== "") {
      return null;
    }
    const email = input.email.trim().toLowerCase();
    return email.length <= 254 && EMAIL.test(email) ? email : null;
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

export async function POST(request: Request) {
  const requestId = randomUUID();
  function reply(status: number) {
    const accepted = status === 202;
    console.info(JSON.stringify({
      event: "waitlist.request",
      requestId,
      status,
    }));
    return Response.json(accepted ? { accepted } : { error: "waitlist_request_failed" }, {
      status,
      headers: { "Cache-Control": "no-store", "X-Request-ID": requestId },
    });
  }

  const origin = process.env.WEBSITE_ORIGIN;
  if (!origin) return reply(503);
  if (request.headers.get("origin") !== origin) return reply(403);
  const contentType = request.headers.get("content-type")?.split(";", 1)[0].trim();
  if (contentType !== "application/json") return reply(415);
  const email = await readInput(request);
  if (!email) return reply(400);

  try {
    await waitlistDatabase().query(
      "INSERT INTO public.waitlist_entries (email, privacy_accepted) VALUES ($1, true) ON CONFLICT DO NOTHING",
      [email],
    );
    return reply(202);
  } catch {
    return reply(503);
  }
}
