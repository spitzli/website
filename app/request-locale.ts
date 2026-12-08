import { cookies, headers } from "next/headers";
import { LOCALE_COOKIE, resolveLocale } from "./locale";

export async function getRequestLocale() {
  const [requestHeaders, requestCookies] = await Promise.all([headers(), cookies()]);
  return resolveLocale(requestHeaders.get("accept-language"), requestCookies.get(LOCALE_COOKIE)?.value);
}
