import type { ReactNode } from "react";
import { getRequestLocale } from "../request-locale";

export default async function WaitlistLayout({ children }: { children: ReactNode }) {
  const locale = await getRequestLocale();
  return <main className="ink grid min-h-svh place-items-center px-5 py-10">
    <div className="w-full max-w-[34rem]">
      <a className="brand mb-8" href="/" aria-label={locale === "de" ? "Spitzli Cloud Startseite" : "Spitzli Cloud home"}>
        <img src="/brand/logo.svg" alt="" width={174} height={29} />
      </a>
      {children}
    </div>
  </main>;
}
