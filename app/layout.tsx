import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { MerchBand, MerchNudge } from "@/components/merch/MerchPromo";
import { MERCH_STORE_OPEN } from "@/lib/merch";
import { MotionLayer } from "@/components/common/MotionLayer";
import { OfflineSupport } from "@/components/common/OfflineSupport";
import { siteConfig } from "@/lib/config";
import { Analytics } from "@vercel/analytics/next";
import { Montserrat, Fraunces } from "next/font/google";

// Fonts are downloaded at build time and served with the site, so they
// keep working offline and never call Google from the visitor's browser.
// Brand kit (Dec 2026): Montserrat for text, TAN Headline for titles.
// TAN Headline is not on Google Fonts, so titles use Fraunces with its
// "soft" and "wonky" axes, the closest free match to its chunky, rounded
// serif. To switch to the licensed TAN file, load it with next/font/local
// under the same --font-headline variable.
const montserrat = Montserrat({
  subsets: ["latin", "latin-ext"],
  variable: "--font-montserrat",
  display: "swap",
});
const headline = Fraunces({
  subsets: ["latin", "latin-ext"],
  axes: ["SOFT", "WONK", "opsz"],
  variable: "--font-headline",
  display: "swap",
});

// Brand black for the browser / phone status bar.
export const viewport: Viewport = {
  themeColor: "#0c0c0c",
};

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.siteUrl),
  title: {
    default: `${siteConfig.name} — Antalya, Türkiye | 31 March – 4 April 2027`,
    template: `%s | ${siteConfig.name}`,
  },
  description: siteConfig.shortDescription,
  keywords: ["EUROXPRO", "AIESEC", "congress", "Antalya", "Türkiye", "Turkish Riviera", "Mediterranean", "international", "leadership", "2027"],
  authors: [{ name: "EUROXPRO'27 Organizing Committee" }],
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "/",
    title: `${siteConfig.name} — Antalya, Türkiye | ${siteConfig.datesLabel}`,
    description: siteConfig.shortDescription,
    siteName: siteConfig.name,
  },
  twitter: {
    card: "summary_large_image",
    title: `${siteConfig.name} — Antalya, Türkiye | ${siteConfig.datesLabel}`,
    description: siteConfig.shortDescription,
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${montserrat.variable} ${headline.variable}`}>
      <body className="min-h-screen flex flex-col antialiased">
        <Navbar />
        <main className="flex-1">{children}</main>
        {MERCH_STORE_OPEN && <MerchBand />}
        <Footer />
        {MERCH_STORE_OPEN && <MerchNudge />}
        <OfflineSupport />
        <MotionLayer />
        <Analytics />
      </body>
    </html>
  );
}
