import { LOCALE_COOKIE } from "../locale";

const paths = new Set(["/", "/imprint", "/privacy", "/terms"]);
const maxAge = 365 * 24 * 60 * 60;

export async function POST(request: Request) {
  const requestOrigin = process.env.WEBSITE_ORIGIN || new URL(request.url).origin;
  if (request.headers.get("origin") !== requestOrigin) return new Response(null, { status: 403 });
  if (!request.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded")) {
    return new Response(null, { status: 415 });
  }
  const reader = request.body?.getReader();
  if (!reader) return new Response(null, { status: 400 });
  const decoder = new TextDecoder();
  let length = 0;
  let body = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > 512) {
      void reader.cancel().catch(() => {});
      return new Response(null, { status: 413 });
    }
    body += decoder.decode(value, { stream: true });
  }
  const form = new URLSearchParams(body + decoder.decode());
  const language = form.get("language");
  const path = form.get("path") ?? "/";
  if (language !== "de" && language !== "en" && language !== "system") {
    return new Response(null, { status: 400 });
  }
  const secure = requestOrigin.startsWith("https:") ? "; Secure" : "";
  const cookie = language === "system" ? "=; Max-Age=0" : `=${language}; Max-Age=${maxAge}`;
  return new Response(null, {
    status: 303,
    headers: {
      "Cache-Control": "no-store",
      Location: paths.has(path) ? path : "/",
      "Set-Cookie": LOCALE_COOKIE + cookie + "; Path=/; HttpOnly; SameSite=Lax" + secure,
    },
  });
}
