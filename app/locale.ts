export type Locale = "en" | "de";
export const LOCALE_COOKIE = "spitzli_locale";

export function resolveLocale(acceptLanguage: string | null, preference?: string): Locale {
  if (preference === "de" || preference === "en") return preference;
  const candidates = (acceptLanguage || "").slice(0, 8192).split(",").flatMap(part => {
    const match = part.trim().match(/^(de|en|\*)(?:-[a-z0-9]{1,8})*(?:\s*;\s*q=(0(?:\.\d{0,3})?|1(?:\.0{0,3})?))?$/i);
    if (!match) return [];
    const quality = match[2] === undefined ? 1 : Number(match[2]);
    return quality > 0 ? [{ language: match[1].toLowerCase(), quality }] : [];
  });
  candidates.sort((a, b) => b.quality - a.quality);
  return candidates[0]?.language === "de" ? "de" : "en";
}
