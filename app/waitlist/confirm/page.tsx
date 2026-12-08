import type { Metadata } from "next";
import { getRequestLocale } from "../../request-locale";
import { ConfirmSignup } from "./confirm-signup";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getRequestLocale();
  return {
    title: locale === "de" ? "E-Mail-Auswahl bestätigen — Spitzli Cloud" : "Confirm email choices — Spitzli Cloud",
    robots: { index: false, follow: false },
  };
}

export default async function ConfirmPage() {
  return <ConfirmSignup locale={await getRequestLocale()} />;
}
