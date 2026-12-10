import BrandText from "@/components/BrandText";
import Link from "next/link";
import Image from "next/image";

// Gedeelde schil voor publieke inhoudspagina's (privacy, voorwaarden, blog):
// logo-header, leesbreedte en lichte footer.
export default function PublicPageShell({
  title,
  intro,
  spatialDetail,
  prose = true,
  children,
}: {
  title: string;
  intro?: string;
  spatialDetail?: boolean;
  prose?: boolean;
  children: React.ReactNode;
}) {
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

      <main className="px-5 py-10 md:py-14" style={{ maxWidth: prose ? "720px" : "90rem", margin: "0 auto" }}>
        <h1 data-spatial-detail={spatialDetail || undefined} className="ddp-display" style={{ letterSpacing: "-0.015em", lineHeight: 1.15, color: "var(--foreground)" }}>
          <BrandText>{title}</BrandText>
        </h1>
        {intro && (
          <p className="mt-3 text-base" style={{ color: "var(--muted)", lineHeight: 1.65 }}><BrandText>{intro}</BrandText></p>
        )}
        <div className={prose ? "mt-8 ddp-prose" : "mt-8"}>{children}</div>
      </main>

      <footer className="ddp-public-footer px-5 py-10 mt-10">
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
              { href: "/support", label: "Support" },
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
