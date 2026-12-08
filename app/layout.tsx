import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Spitzli Cloud — One control plane. Your cloud.",
  description: "Ship and operate your apps from one workspace. Request early access to Spitzli Cloud.",
  icons: { icon: "/brand/favicon.svg" },
  openGraph: {
    title: "Spitzli Cloud — One control plane. Your cloud.",
    description: "Ship and operate your apps from one workspace.",
    type: "website",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
