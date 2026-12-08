import type { Metadata } from "next";
import { getRequestLocale } from "../../request-locale";
import { ConfirmSignup } from "../confirm/confirm-signup";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getRequestLocale();
  return {
    title: locale === "de" ? "Einwilligung widerrufen — Spitzli Cloud" : "Withdraw email consent — Spitzli Cloud",
    robots: { index: false, follow: false },
  };
}

export default async function WithdrawPage() {
  return <ConfirmSignup locale={await getRequestLocale()} withdraw />;
}
