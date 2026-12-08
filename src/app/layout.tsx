import type { Metadata } from "next";
import { Outfit } from "next/font/google";
import "./globals.css";
import { LangProvider } from "@/components/LangProvider";
import DreamDayDialogs from "@/components/DreamDayDialogs";
import MagneticActions from "@/components/MagneticActions";
import CookieBanner from "@/components/CookieBanner";
import ClientErrorReporter from "@/components/ClientErrorReporter";
import { SpatialInteractions } from "@/components/SpatialOverlay";

const outfit = Outfit({ variable: "--font-outfit", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: {
    default: "DreamDay Platform: plan jullie trouwdag zonder stress",
    template: "%s | DreamDay Platform",
  },
  description: "Stel je dream team samen, regel offertes en facturen en maak je draaiboek, alles in één app. Gratis voor bruidsparen.",
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "https://dreamdaypartners-production.up.railway.app"),
  openGraph: {
    type: "website",
    locale: "nl_NL",
    url: "/",
    siteName: "DreamDay Platform",
    title: "DreamDay Platform: plan jullie trouwdag zonder stress",
    description: "Stel je dream team samen, regel offertes en facturen en maak je draaiboek, alles in één app. Gratis voor bruidsparen.",
    images: [{ url: "/images/og-image.png", width: 1200, height: 630, alt: "DreamDay Platform" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "DreamDay Platform: plan jullie trouwdag zonder stress",
    description: "Stel je dream team samen, regel offertes en facturen en maak je draaiboek, alles in één app.",
    images: ["/images/og-image.png"],
  },
  icons: {
    icon: [
      { url: "/images/logo.svg", media: "(prefers-color-scheme: light)" },
      { url: "/images/logo-wit.svg", media: "(prefers-color-scheme: dark)" },
    ],
    apple: "/images/logo.svg",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="nl" className={`${outfit.variable} h-full`}>
      <body className="min-h-full">
        <LangProvider><DreamDayDialogs>{children}</DreamDayDialogs></LangProvider>
        <CookieBanner />
        <ClientErrorReporter />
        <SpatialInteractions />
        <MagneticActions />
      </body>
    </html>
  );
}
