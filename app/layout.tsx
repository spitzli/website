import type { Metadata, Viewport } from "next";
import { getRequestLocale } from "./request-locale";
import "./globals.css";

export const viewport: Viewport = { themeColor: "#1a1a20", colorScheme: "dark" };

export async function generateMetadata(): Promise<Metadata> {
  const german = await getRequestLocale() === "de";
  const title = german ? "Spitzli Cloud — Eine zentrale Steuerung. Deine Cloud." : "Spitzli Cloud — One control plane. Your cloud.";
  const description = german
    ? "Stelle deine Apps bereit und betreibe sie in einem Workspace. Beantrage frühen Zugang zu Spitzli Cloud."
    : "Ship and operate your apps from one workspace. Request early access to Spitzli Cloud.";

  return {
    metadataBase: new URL("https://spitzli.cloud"),
    title,
    description,
    icons: { icon: "/brand/favicon.svg" },
    openGraph: { title, description, type: "website", locale: german ? "de_DE" : "en_GB" },
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getRequestLocale();
  return <html lang={locale}><body>{children}</body></html>;
}
