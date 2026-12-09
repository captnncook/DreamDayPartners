import BrandText from "@/components/BrandText";
import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import ScrollRoadmap from "./ScrollRoadmap";

export const metadata: Metadata = {
  title: "Roadmap · DreamDay Platform",
  description: "Hoever staan we met DreamDay Platform, welke mijlpalen komen er nog, en wanneer verwachten we live te gaan.",
};

export default function RoadmapPage() {
  return (
    <div className="min-h-screen" style={{ background: "var(--background)" }}>
      <header className="px-5 md:px-10 py-4" style={{ borderBottom: "1px solid var(--border)" }}>
        <div className="flex items-center justify-between" style={{ maxWidth: "1040px", margin: "0 auto" }}>
          <Link href="/" className="inline-flex items-center gap-2">
            <Image src="/images/logo.svg" alt="DreamDay Platform" width={28} height={28} />
            <span className="ddp-display" style={{ fontWeight: 700, fontSize: "0.95rem", letterSpacing: "-0.02em", color: "var(--foreground)" }}>
              DreamDay<span className="ddp-brand-platform"> Platform</span>
            </span>
          </Link>
          <Link href="/login" className="text-sm" style={{ color: "var(--gold-deep)", fontWeight: 600 }}>
            Inloggen
          </Link>
        </div>
      </header>

      <div className="px-5 py-10 md:py-14" style={{ maxWidth: "1040px", margin: "0 auto" }}>
        <h1 className="ddp-display" style={{ letterSpacing: "-0.015em", lineHeight: 1.15, color: "var(--foreground)" }}>
          Roadmap
        </h1>
        <p className="mt-3 text-base" style={{ color: "var(--muted)", lineHeight: 1.65, maxWidth: "640px" }}>
          Hoever staan we, welke stappen komen er nog en wanneer gaan we live?
        </p>
      </div>

      <main className="px-5 pb-14">
        <ScrollRoadmap />
      </main>

      <footer className="ddp-public-footer px-5 py-10">
        <div className="flex flex-col md:flex-row items-center justify-between gap-5" style={{ maxWidth: "1040px", margin: "0 auto" }}>
          <div className="flex items-center gap-2">
            <Image src="/images/logo.svg" alt="DreamDay Platform" width={24} height={24} />
            <span style={{ fontWeight: 600, fontSize: "var(--text-md)", color: "var(--muted)" }}><BrandText /></span>
          </div>
          <div className="flex flex-wrap justify-center gap-5">
            {[
              { href: "/blog", label: "Blog" },
              { href: "/roadmap", label: "Roadmap" },
              { href: "/privacy", label: "Privacybeleid" },
              { href: "/voorwaarden", label: "Algemene voorwaarden" },
              { href: "/leveranciers", label: "Vind leveranciers" },
            ].map((l) => (
              <Link key={l.href} href={l.href} style={{ fontSize: "var(--text-base)", color: "var(--muted)", textDecoration: "none" }}>{l.label}</Link>
            ))}
          </div>
          <p style={{ fontSize: "var(--text-sm)", color: "var(--muted)" }}>© 2026 <BrandText /></p>
        </div>
      </footer>
    </div>
  );
}
