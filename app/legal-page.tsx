import type { ReactNode } from "react";
import type { Locale } from "./locale";
import { LanguageSwitcher } from "./language-switcher";

export function LegalPage({ children, locale, path }: { children: ReactNode; locale: Locale; path: string }) {
  const german = locale === "de";
  return <main className="wrap legal">
    <div className="flex flex-wrap items-center justify-between gap-4">
      <a className="underlink" href="/">← Spitzli Cloud</a>
      <LanguageSwitcher path={path} locale={locale} />
    </div>
    <article>{children}</article>
    <nav className="mt-8 flex flex-wrap gap-5" aria-label={german ? "Rechtliches" : "Legal"}>
      <a href="/imprint">{german ? "Impressum" : "Legal notice"}</a>
      <a href="/privacy">{german ? "Datenschutz" : "Privacy"}</a>
      <a href="/terms">{german ? "AGB" : "Terms"}</a>
    </nav>
  </main>;
}
