import type { Locale } from "./locale";

export function LanguageSwitcher({ path, locale }: { path: string; locale: Locale }) {
  const german = locale === "de";
  return <form className="languages inline-flex shrink-0 items-center" method="post" action="/language" aria-label={german ? "Sprache" : "Language"}>
    <input type="hidden" name="path" value={path} />
    <button name="language" value="de" type="submit" lang="de" aria-label="Deutsch" aria-pressed={german}>DE</button>
    <button name="language" value="en" type="submit" lang="en" aria-label="English" aria-pressed={!german}>EN</button>
  </form>;
}
