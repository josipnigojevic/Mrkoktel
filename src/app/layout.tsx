import type { Metadata, Viewport } from "next";
import "./globals.css";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = {
  title: {
    default: "Mr Koktel — Cocktail knowledge, with structure",
    template: "%s — Mr Koktel"
  },
  description: "A professional cocktail library and transparent, deterministic cocktail design engine.",
  metadataBase: new URL(process.env.APP_ORIGIN ?? "http://localhost:3000"),
  applicationName: "Mr Koktel",
  manifest: "/manifest.webmanifest",
  robots: { index: true, follow: true },
  openGraph: {
    title: "Mr Koktel",
    description: "Cocktail knowledge, with structure.",
    type: "website"
  }
};

export const viewport: Viewport = {
  colorScheme: "dark",
  themeColor: "#0c0d0d"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#main-content">Skip to content</a>
        <div className="site-shell">
          <SiteHeader />
          <main id="main-content">{children}</main>
          <SiteFooter />
        </div>
      </body>
    </html>
  );
}
