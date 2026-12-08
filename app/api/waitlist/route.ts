import { randomUUID } from "node:crypto";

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
    return email.length <= 254 && EMAIL.test(email) ? { email, privacyAccepted: true } : null;
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

export async function POST(request: Request) {
  const requestId = randomUUID();
  function reply(status: number, upstream?: Response) {
    const accepted = status === 202;
    const upstreamRequestId = upstream?.headers.get("x-request-id");
    console.info(JSON.stringify({
      event: "waitlist.request",
      requestId,
      status,
      upstreamStatus: upstream?.status,
      upstreamRequestId,
    }));
    return Response.json(accepted ? { accepted } : { error: "waitlist_request_failed" }, {
      status,
      headers: { "Cache-Control": "no-store", "X-Request-ID": requestId },
    });
  }

  const origin = process.env.WEBSITE_ORIGIN || new URL(request.url).origin;
  if (request.headers.get("origin") !== origin) return reply(403);
  const contentType = request.headers.get("content-type")?.split(";", 1)[0].trim();
  if (contentType !== "application/json") return reply(415);
  const input = await readInput(request);
  if (!input) return reply(400);

  const endpoint = process.env.WAITLIST_ENDPOINT;
  if (!endpoint) return reply(503);

  try {
    const upstream = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin },
      body: JSON.stringify(input),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(6000),
    });
    if (upstream.status === 202) {
      const result = await upstream.json();
      return reply(result?.accepted === true ? 202 : 503, upstream);
    }
    await upstream.body?.cancel();
    if (upstream.status === 429) return reply(429, upstream);
    if (upstream.status === 400 || upstream.status === 422) return reply(400, upstream);
    return reply(503, upstream);
  } catch {
    return reply(503);
  }
}
