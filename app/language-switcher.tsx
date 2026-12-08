import type { Locale } from "./locale";

export function LanguageSwitcher({ path, locale }: { path: string; locale: Locale }) {
  const german = locale === "de";
  return <form className="languages flex flex-wrap items-center gap-2" method="post" action="/language" aria-label={german ? "Sprache" : "Language"}>
    <input type="hidden" name="path" value={path} />
    <button name="language" value="system" type="submit">{german ? "Browsersprache" : "Browser language"}</button>
    <button name="language" value="de" type="submit" lang="de">Deutsch</button>
    <button name="language" value="en" type="submit" lang="en">English</button>
  </form>;
}
