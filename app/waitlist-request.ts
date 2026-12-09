import { createHash } from "node:crypto";

const MAX_BODY_BYTES = 2048;

export function hashWaitlistToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function readWaitlistBody(request: Request): Promise<string | null> {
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
    return new TextDecoder("utf-8", { fatal: true }).decode(buffer.subarray(0, length));
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

export async function readWaitlistJson(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const body = await readWaitlistBody(request);
    if (body === null) return null;
    const input: unknown = JSON.parse(body);
    return input && typeof input === "object" && !Array.isArray(input)
      ? input as Record<string, unknown>
      : null;
  } catch {
    return null;
  }
}
