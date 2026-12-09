"use client";

import BrandText from "@/components/BrandText";
import SegmentedControl from "@/components/SegmentedControl";

import Link from "next/link";
import Image from "next/image";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import SavingsExample from "./SavingsExample";
import HomeEvents, { type HomeHighlights } from "@/components/HomeEvents";
import ScrollReveal from "@/components/ScrollReveal";
import { Check, ArrowRight, ChevronDown, LogOut } from "lucide-react";
import { useLang } from "@/components/LangProvider";
import type { T } from "@/lib/i18n";

const stepImages = [
  "/images/Wild Heart Tales-25.webp",
  "/images/homepage/planning-dashboard.webp",
  "/images/homepage/wedding-timeline.webp",
];

type VendorStory = { value: string; label: string; pain: string; solution: string };

/* ─── Sub-components ────────────────────────────────────── */

function FeatureCard({ title, desc, delay = 0 }: { title: string; desc: string; delay?: number }) {
  return (
    <ScrollReveal delay={delay}>
      <div className="ddp-card ddp-card-glass h-full">
        <h3 style={{ fontSize: "var(--text-xl)", color: "var(--foreground)", letterSpacing: "-0.02em", marginBottom: "var(--space-3)" }}>
          {title}
        </h3>
        <p style={{ fontSize: "var(--text-md)", color: "var(--muted)", lineHeight: 1.7 }}>{desc}</p>
      </div>
    </ScrollReveal>
  );
}

function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-border last:border-b-0">
      <button
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="w-full text-left flex items-center justify-between gap-4"
        style={{ background: "none", border: "none", cursor: "pointer", padding: "1.375rem 0" }}
      >
        <span style={{ fontSize: "var(--text-lg)", fontWeight: 600, color: "var(--foreground)", letterSpacing: "-0.01em" }}><BrandText>{q}</BrandText></span>
        <ChevronDown className="w-4 h-4 flex-shrink-0" style={{ color: "var(--muted)", transform: open ? "rotate(180deg)" : "rotate(0deg)", transition: "transform 0.25s" }} />
      </button>
      <div className="ddp-disclosure" data-open={open} inert={!open}>
        <div>
          <p className="pb-5 text-muted"><BrandText>{a}</BrandText></p>
        </div>
      </div>
    </div>
  );
}

function SidebarItem({ label, isActive, onClick }: { label: string; isActive: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="w-full text-left"
      style={{
        fontSize: "var(--text-lg)", fontWeight: isActive ? 700 : 500, padding: "0.625rem 1rem",
        borderRadius: "10px", border: "none", cursor: "pointer",
        transition: "background 140ms var(--ease-out), color 140ms var(--ease-out), border-color 140ms var(--ease-out), transform 100ms var(--ease-out)",
        background: isActive ? "var(--accent-soft)" : "transparent",
        color: isActive ? "var(--foreground)" : "var(--muted)",
        borderLeft: `3px solid ${isActive ? "var(--primary)" : "transparent"}`,
      }}
    >
      {label}
    </button>
  );
}

function VendorStoryPicker({ stories, painHeading, solutionHeading }: { stories: VendorStory[]; painHeading: string; solutionHeading: string }) {
  const [active, setActive] = useState<string>(stories[0].value);
  const story = stories.find((s) => s.value === active);

  return (
    <div className="flex flex-col lg:flex-row gap-6 lg:gap-12">
      {/* Sidebar — desktop only */}
      <div className="hidden lg:flex flex-col gap-1 lg:w-64 flex-shrink-0">
        {stories.map((s) => (
          <SidebarItem key={s.value} label={s.label} isActive={active === s.value} onClick={() => setActive(s.value)} />
        ))}
      </div>

      {/* Dropdown — mobile/tablet only */}
      <div className="lg:hidden">
        <select
          value={active}
          onChange={(e) => setActive(e.target.value)}
          className="ddp-select"
          style={{ fontWeight: 700, fontSize: "var(--text-xl)" }}
        >
          {stories.map((s) => (
            <option key={s.value} value={s.value}>{s.label}</option>
          ))}
        </select>
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        {story && (
          <div key={story.value} className="ddp-card animate-fade-in">
            <p className="ddp-section-label mb-3" style={{ color: "var(--primary)" }}>{story.label}: {painHeading}</p>
            <p style={{ fontSize: "var(--text-2xl)", color: "var(--foreground)", lineHeight: 1.7, marginBottom: "var(--space-7)" }}>
              {story.pain}
            </p>
            <p className="ddp-section-label mb-3" style={{ color: "var(--primary)" }}>{solutionHeading}</p>
            <p style={{ fontSize: "var(--text-2xl)", color: "var(--muted)", lineHeight: 1.7 }}>
              {story.solution}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

/* ─── Page ──────────────────────────────────────────────── */

export default function LandingPage({ events, blogs }: HomeHighlights) {
  const router = useRouter();
  const { t, toggle, lang } = useLang();
  const l: T["landing"] = t.landing;
  const [photoTurn, setPhotoTurn] = useState(0);
  const portfolio = [
    { src: "/images/20260509_TheRolinos_TEMP_10045.webp", alt: l.recognition.imageAlt },
    { src: stepImages[0], alt: l.howItWorksSection.steps[0].imageAlt },
  ];
  const photoIndex = photoTurn % portfolio.length;
  const [scrolled, setScrolled] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);
  const [audience, setAudience] = useState<"couple" | "vendor">("couple");

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const hash = window.location.hash;
    if (hash === "#leveranciers") { setAudience("vendor"); return; }
    if (hash === "#bruidsparen") { setAudience("couple"); return; }
    const saved = localStorage.getItem("ddp-audience");
    if (saved === "couple" || saved === "vendor") setAudience(saved);
  }, []);

  function switchAudience(next: "couple" | "vendor") {
    setAudience(next);
    localStorage.setItem("ddp-audience", next);
    window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setLoggedIn(Boolean(d?.user)))
      .catch(() => {});
  }, []);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setLoggedIn(false);
    router.push("/");
    router.refresh();
  }

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "var(--background)", color: "var(--foreground)" }}>

      {/* ── Nav ─────────────────────────────────────────── */}
      <nav
        className="sticky top-0 z-50 flex items-center px-3 sm:px-5 md:px-10"
        style={{
          height: "68px",
          gap: "var(--space-2)",
          background: "var(--glass)",
          backdropFilter: "var(--glass-blur)",
          WebkitBackdropFilter: "var(--glass-blur)",
          borderBottom: scrolled ? "1px solid var(--border)" : "1px solid transparent",
          transition: "background 200ms var(--ease-out), border-color 200ms var(--ease-out)",
        }}
      >
        <Link href="/" className="flex items-center gap-2 flex-shrink-0" aria-label="DreamDay Platform">
          <Image src="/images/logo.svg" alt="DreamDay Platform" width={28} height={28} />
          <span className="hidden min-[440px]:inline" style={{ fontWeight: 600, fontSize: "0.9rem", letterSpacing: "-0.03em", color: "var(--foreground)" }}>
            DreamDay<span className="hidden sm:inline ddp-brand-platform"> Platform</span>
          </span>
        </Link>

        <div className="hidden lg:flex items-center gap-0 flex-1 justify-center">
          {[
            { href: "#hoe-het-werkt", label: audience === "vendor" ? l.vendorBenefits.label : l.nav.howItWorks },
            { href: "#prijzen",       label: l.nav.pricing },
            { href: "#faq",           label: l.nav.faq },
            { href: "/evenementen",   label: "Evenementen" },
            { href: "/leveranciers",  label: l.nav.findVendors },
          ].map((n) => (
            <a key={n.href} href={n.href} className="ddp-btn-ghost" style={{ fontSize: "var(--text-base)", fontWeight: 500, color: "var(--foreground)", padding: "0.35rem 0.7rem" }}>
              {n.label}
            </a>
          ))}
        </div>

        <div className="flex items-center gap-1 sm:gap-2 ml-auto flex-shrink-0">
          <button
            onClick={toggle}
            className="ddp-btn-ghost"
            style={{ fontSize: "var(--text-base)", fontWeight: 600, color: "var(--muted)", padding: "0.35rem 0.6rem" }}
            aria-label="Switch language"
          >
            {t.common.switchLang}
          </button>
          {loggedIn ? (
            <>
              <Link href="/dashboard" className="ddp-btn-primary" style={{ fontSize: "var(--text-base)", padding: "0.45rem 1.125rem" }}>
                {l.nav.profile}
              </Link>
              <button
                onClick={handleLogout}
                className="ddp-btn-ghost"
                style={{ fontSize: "var(--text-base)", color: "var(--muted)", padding: "0.45rem 0.625rem" }}
                title={l.nav.logoutTitle}
                aria-label={l.nav.logoutTitle}
              >
                <LogOut className="w-4 h-4" />
              </button>
            </>
          ) : (
            <>
              <div>
                <Link href="/login" className="ddp-btn-ghost" style={{ fontSize: "var(--text-base)", color: "var(--foreground)", padding: "0.35rem 0.75rem" }}>
                  {l.nav.login}
                </Link>
              </div>

            </>
          )}
        </div>
      </nav>

      <main>
      {/* ── Hero ─────────────────────────────────────────── */}
      <section className="relative overflow-hidden" style={{ background: "var(--gradient-hero)", minHeight: "min(76dvh, 840px)", display: "flex", alignItems: "center" }}>
        <div className="w-full px-5 py-12 md:px-10 md:py-16 lg:py-20" style={{ maxWidth: "clamp(1200px, 82vw, 1600px)", margin: "0 auto" }}>
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:gap-12 xl:gap-16">
            {/* Text */}
            <div className="lg:w-1/2 animate-fade-in">
              <SegmentedControl value={audience} className="mb-5">
                <button type="button" aria-pressed={audience === "couple"} onClick={() => switchAudience("couple")}>{l.nav.forCouples}</button>
                <button type="button" aria-pressed={audience === "vendor"} onClick={() => switchAudience("vendor")}>{l.nav.forVendors}</button>
              </SegmentedControl>
              <h1
                className="ddp-display"
                style={{
                  fontSize: "clamp(2.5rem, 7vw, 5rem)",
                  letterSpacing: "-0.055em",
                  lineHeight: 1.02,
                  color: "var(--foreground)",
                  marginBottom: "var(--space-8)",
                }}
              >
                {audience === "couple" ? l.hero.title1 : l.heroVendor.title1}{" "}
                <span style={{ color: "var(--primary-light)" }}>
                  {audience === "couple" ? l.hero.titleHighlight : l.heroVendor.titleHighlight}
                </span>
              </h1>
              <p style={{ fontSize: "clamp(1rem, 2.5vw, 1.125rem)", color: "var(--muted)", maxWidth: "440px", lineHeight: 1.7, marginBottom: "2.5rem" }}>
                {audience === "couple" ? l.hero.sub : l.heroVendor.sub}
              </p>
              <div className="flex flex-wrap gap-3 mb-6" style={{ position: "relative", zIndex: 1 }}>
                {audience === "couple" ? (
                  <>
                    <Link href="/aanmelden?type=couple" className="ddp-btn-primary" style={{ fontSize: "var(--text-lg)", padding: "0.75rem 1.875rem" }}>
                      {l.hero.ctaPrimary}
                    </Link>
                    <Link href="/leveranciers" className="ddp-btn-secondary" style={{ fontSize: "var(--text-lg)", padding: "0.75rem 1.875rem", borderColor: "var(--color-charcoal)", color: "var(--color-charcoal)" }}>
                      {l.hero.ctaSecondary}
                    </Link>
                  </>
                ) : (
                  <>
                    <Link href="/aanmelden?type=vendor" className="ddp-btn-primary" style={{ fontSize: "var(--text-lg)", padding: "0.75rem 1.875rem" }}>
                      {l.heroVendor.ctaPrimary}
                    </Link>
                    <a href="#prijzen" className="ddp-btn-secondary" style={{ fontSize: "var(--text-lg)", padding: "0.75rem 1.875rem", borderColor: "var(--color-charcoal)", color: "var(--color-charcoal)" }}>
                      {l.heroVendor.ctaSecondary}
                    </a>
                  </>
                )}
              </div>
            </div>

            {/* Hero image */}
            <div className="w-full min-w-0 animate-fade-in lg:w-1/2">
              <div className={`landing-hero-media landing-hero-media--${audience}`}>
                <Image
                  src={audience === "couple"
                    ? "/images/Erwin_Annelin_183.webp"
                    : "/images/Bjorn-en-Newena_14-06-2025_Lisan-Spiegelaar-fotografie_409.webp"}
                  alt={audience === "couple" ? l.hero.imageAlt : l.heroVendor.imageAlt}
                  fill
                  sizes="(min-width: 1440px) 40vw, (min-width: 1024px) 46vw, (min-width: 768px) calc(100vw - 80px), calc(100vw - 40px)"
                  loading="eager"
                  fetchPriority="high"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── "The Future" brand strip ──────────────────────── */}
      <section className="ddp-light-panel border-y border-border px-5 py-12 text-center">
        <h2>{audience === "vendor" ? (lang === "nl" ? "Grip op elke bruiloft." : "Keep every wedding on track.") : l.brandStrip.title}</h2>
        <p className="mt-3 text-muted">{l.brandStrip.sub}</p>
      </section>

      {audience === "couple" && (
      <section className="px-5 py-24 md:py-32" style={{ background: "var(--background)" }}>
        <div style={{ maxWidth: "clamp(1040px, 74vw, 1440px)", margin: "0 auto" }}>
          <div className="grid items-center gap-6 lg:grid-cols-[2fr_3fr] lg:gap-x-16 lg:gap-y-4">
            <ScrollReveal className="lg:col-start-2 lg:row-start-1 lg:self-end">
              <h2 className="ddp-display" style={{ fontSize: "clamp(2rem, 5vw, 3rem)", letterSpacing: "-0.045em", lineHeight: 1.05, color: "var(--foreground)" }}>
                {l.recognition.titleNormal}{" "}
                <span style={{ color: "var(--muted)", fontWeight: 500 }}>{l.recognition.titleMuted}</span>
              </h2>
            </ScrollReveal>
            <ScrollReveal className="lg:col-start-1 lg:row-span-2 lg:row-start-1">
              <div className="ddp-photo-stack" data-turned={photoTurn > 0}>
                {portfolio.map((photo, index) => (
                  <Image key={photo.src} src={photo.src} alt={index === photoIndex ? photo.alt : ""}
                    aria-hidden={index !== photoIndex} width={1600} height={1067}
                    sizes="(min-width: 1024px) 38vw, calc(100vw - 40px)"
                    className={`landing-recognition-photo ddp-photo-${index === photoIndex ? "front" : "back"}`} />
                ))}
                <button type="button" className="ddp-btn-secondary" onClick={() => setPhotoTurn(turn => turn + 1)}
                  aria-label={lang === "en" ? "Next wedding photo" : "Volgende trouwfoto"}>
                  {photoIndex + 1} / {portfolio.length}<ArrowRight size={16} aria-hidden="true" />
                </button>
              </div>
            </ScrollReveal>
            <ScrollReveal className="lg:col-start-2 lg:row-start-2 lg:self-start" delay={100}>
              <p style={{ fontSize: "var(--text-2xl)", color: "var(--muted)", lineHeight: 1.75, marginBottom: "var(--space-7)" }}>
                {l.recognition.p1}
              </p>
              <p style={{ fontSize: "var(--text-2xl)", color: "var(--foreground)", lineHeight: 1.75, fontWeight: 500 }}>
                <BrandText>{l.recognition.p2}</BrandText>
              </p>
            </ScrollReveal>
          </div>
        </div>
      </section>
      )}

      {/* ── Hoe het werkt / voordelen ─────────────────────── */}
      {audience === "couple" ? <section id="hoe-het-werkt" className="px-5 py-24 md:py-32" style={{ background: "var(--sand)" }}>
        <div style={{ maxWidth: "clamp(1040px, 74vw, 1440px)", margin: "0 auto" }}>
          <ScrollReveal>
            <p style={{ fontSize: "var(--text-sm)", fontWeight: 700, letterSpacing: "0.10em", textTransform: "uppercase", color: "var(--primary)", marginBottom: "var(--space-5)" }}>{l.howItWorksSection.label}</p>
            <h2 className="ddp-display" style={{ fontSize: "clamp(2rem, 5vw, 3rem)", letterSpacing: "-0.045em", lineHeight: 1.05, color: "var(--foreground)", marginBottom: "var(--space-11)", maxWidth: "520px" }}>
              {l.howItWorksSection.title1}{" "}<span style={{ color: "var(--muted)", fontWeight: 500 }}>{l.howItWorksSection.title2}</span>
            </h2>
          </ScrollReveal>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-3 lg:gap-6">
            {l.howItWorksSection.steps.map((step, i) => {
              return (
                <ScrollReveal key={step.n} delay={i * 100}>
                  <div style={{ background: "white", borderRadius: "20px", overflow: "hidden", border: "1px solid rgba(0,0,0,0.05)", height: "100%" }}>
                    <div className={`landing-step-media${i > 0 ? " landing-step-media--product" : ""}`}>
                      <Image
                        src={stepImages[i]}
                        alt={step.imageAlt}
                        fill
                        sizes="(min-width: 1024px) 30vw, (min-width: 768px) 31vw, calc(100vw - 40px)"
                      />
                    </div>
                    <div style={{ padding: "1.375rem 1.5rem 1.5rem" }}>
                      <h3 style={{ fontSize: "var(--text-2xl)", letterSpacing: "-0.02em", color: "var(--foreground)", marginBottom: "var(--space-3)" }}>{step.title}</h3>
                      <p style={{ fontSize: "0.9rem", color: "var(--muted)", lineHeight: 1.65 }}>{step.desc}</p>
                    </div>
                  </div>
                </ScrollReveal>
              );
            })}
          </div>
        </div>
      </section> : (
        <section id="hoe-het-werkt" className="bg-sand px-5 py-20 md:py-28">
          <div className="mx-auto max-w-[1280px]">
            <h2 className="ddp-display mb-8 text-3xl md:text-4xl">{l.vendorBenefits.title}</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {l.vendorBenefits.items.map(benefit => (
                <div className="ddp-card ddp-card-glass" key={benefit.title}>
                  <h3 className="mb-2 text-xl">{benefit.title}</h3>
                  <p className="text-sm text-muted">{benefit.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ── Functies voor bruidsparen ─────────────────────── */}
      {audience === "couple" && (
      <section id="bruidsparen" className="px-5 py-24 md:py-32" style={{ background: "var(--background)" }}>
        <div style={{ maxWidth: "clamp(1040px, 74vw, 1440px)", margin: "0 auto" }}>
          <div className="flex flex-col lg:flex-row gap-12 lg:gap-16 items-start">
            {/* Left: text + features grid */}
            <div className="flex-1">
              <ScrollReveal>
                <p style={{ fontSize: "var(--text-sm)", fontWeight: 700, letterSpacing: "0.10em", textTransform: "uppercase", color: "var(--primary)", marginBottom: "var(--space-5)" }}>{l.couples.label}</p>
                <h2 className="ddp-display" style={{ fontSize: "clamp(2rem, 5vw, 3rem)", letterSpacing: "-0.045em", lineHeight: 1.05, color: "var(--foreground)", marginBottom: "var(--space-5)" }}>
                  {l.couples.title1}{" "}<span style={{ color: "var(--muted)", fontWeight: 500 }}>{l.couples.title2}</span>
                </h2>
                <p style={{ fontSize: "var(--text-xl)", color: "var(--muted)", lineHeight: 1.65, marginBottom: "2.5rem", maxWidth: "400px" }}>
                  {l.couples.sub}
                </p>
              </ScrollReveal>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 mb-10">
                {l.couples.features.map((f, i) => (
                  <FeatureCard key={f.title} title={f.title} desc={f.desc} delay={i * 60} />
                ))}
              </div>

              <ScrollReveal>
                <Link href="/aanmelden?type=couple" className="ddp-btn-primary" style={{ fontSize: "var(--text-lg)", padding: "0.75rem 1.875rem" }}>
                  {l.couples.cta} <ArrowRight className="w-4 h-4" />
                </Link>
              </ScrollReveal>
            </div>

            {/* Right: image */}
            <ScrollReveal className="w-full max-w-[500px] self-center lg:w-80 lg:shrink-0 lg:self-start" delay={150}>
              <figure className="landing-product-preview">
                <Image
                  src="/images/homepage/wedding-overview.webp"
                  alt={l.couples.imageAlt}
                  width={1028}
                  height={1080}
                  sizes="(min-width: 1024px) 320px, (min-width: 540px) 500px, calc(100vw - 40px)"
                  className="h-auto w-full"
                />
                <figcaption className="border-t border-border bg-white px-5 py-4 text-sm text-muted">
                  {l.couples.imageCaption}
                </figcaption>
              </figure>
            </ScrollReveal>
          </div>
        </div>
      </section>
      )}

      {/* ── Voor leveranciers ────────────────────────────── */}
      {audience === "vendor" && (
      <section id="leveranciers" className="px-5 py-24 md:py-32" style={{ background: "var(--sand)" }}>
        <div style={{ maxWidth: "clamp(1040px, 74vw, 1440px)", margin: "0 auto" }}>
          <div className="flex flex-col lg:flex-row-reverse gap-12 lg:gap-16 items-start">
            {/* Right (visually): features */}
            <div className="flex-1">
              <ScrollReveal>
                <p style={{ fontSize: "var(--text-sm)", fontWeight: 700, letterSpacing: "0.10em", textTransform: "uppercase", color: "var(--primary)", marginBottom: "var(--space-5)" }}>{l.vendorsSection.label}</p>
                <h2 className="ddp-display" style={{ fontSize: "clamp(2rem, 5vw, 3rem)", letterSpacing: "-0.045em", lineHeight: 1.05, color: "var(--foreground)", marginBottom: "var(--space-5)" }}>
                  {l.vendorsSection.title1}{" "}<span style={{ color: "var(--muted)", fontWeight: 500 }}>{l.vendorsSection.title2}</span>
                </h2>
                <p style={{ fontSize: "var(--text-xl)", color: "var(--muted)", lineHeight: 1.65, marginBottom: "2.5rem", maxWidth: "400px" }}>
                  <BrandText>{l.vendorsSection.sub}</BrandText>
                </p>
              </ScrollReveal>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 mb-10">
                {l.vendorsSection.features.map((f, i) => (
                  <FeatureCard key={f.title} title={f.title} desc={f.desc} delay={i * 60} />
                ))}
              </div>

              <ScrollReveal>
                <Link href="/aanmelden?type=vendor" className="ddp-btn-primary" style={{ fontSize: "var(--text-lg)", padding: "0.75rem 1.875rem" }}>
                  {l.vendorsSection.cta}
                </Link>
              </ScrollReveal>
            </div>

            {/* Left: image */}
            <ScrollReveal className="w-full max-w-[500px] self-center lg:w-80 lg:shrink-0 lg:self-start" delay={150}>
              <figure className="landing-product-preview">
                <Image
                  src="/images/homepage/vendor-dashboard.webp"
                  alt={l.vendorsSection.imageAlt}
                  width={1028}
                  height={900}
                  sizes="(min-width: 1024px) 320px, (min-width: 540px) 500px, calc(100vw - 40px)"
                  className="h-auto w-full"
                />
                <figcaption className="border-t border-border bg-white px-5 py-4 text-sm text-muted">
                  {l.vendorsSection.imageCaption}
                </figcaption>
              </figure>
            </ScrollReveal>
          </div>
        </div>
      </section>
      )}

      {/* ── Per leveranciersoort ──────────────────────────── */}
      {audience === "vendor" && (
      <section className="px-5 py-24 md:py-32" style={{ background: "#ffffff" }}>
        <div style={{ maxWidth: "clamp(1040px, 74vw, 1440px)", margin: "0 auto" }}>
          <ScrollReveal>
            <p style={{ fontSize: "var(--text-sm)", fontWeight: 700, letterSpacing: "0.10em", textTransform: "uppercase", color: "var(--primary)", marginBottom: "var(--space-5)" }}>{l.perVendor.label}</p>
            <h2 className="ddp-display" style={{ fontSize: "clamp(2rem, 5vw, 3rem)", letterSpacing: "-0.045em", lineHeight: 1.05, color: "var(--foreground)", marginBottom: "var(--space-5)", maxWidth: "640px" }}>
              {l.perVendor.title1}{" "}<span style={{ color: "var(--muted)", fontWeight: 500 }}>{l.perVendor.title2}</span>
            </h2>
            <p style={{ fontSize: "var(--text-xl)", color: "var(--muted)", marginBottom: "var(--space-7)", maxWidth: "520px" }}>
              {l.perVendor.sub1}
            </p>
            <p style={{ fontSize: "var(--text-md)", color: "var(--muted)", marginBottom: "2.5rem", maxWidth: "520px" }}>
              {l.perVendor.sub2Pre}{" "}
              <button onClick={() => switchAudience("couple")} style={{ color: "var(--primary)", fontWeight: 600, textDecoration: "underline", background: "none", border: "none", cursor: "pointer", padding: 0, font: "inherit" }}>{l.perVendor.sub2Link}</button>.
            </p>
          </ScrollReveal>
          <ScrollReveal delay={80}>
            <SavingsExample english={lang === "en"} />
            <VendorStoryPicker stories={l.perVendor.stories} painHeading={l.perVendor.painHeading} solutionHeading={l.perVendor.solutionHeading} />
          </ScrollReveal>
        </div>
      </section>
      )}

      {/* ── Prijzen ──────────────────────────────────────── */}
      <section id="prijzen" className="px-5 py-24 md:py-32" style={{ background: "var(--sand)" }}>
        <div style={{ maxWidth: "clamp(1040px, 74vw, 1440px)", margin: "0 auto" }}>
          <ScrollReveal>
            <p style={{ fontSize: "var(--text-sm)", fontWeight: 700, letterSpacing: "0.10em", textTransform: "uppercase", color: "var(--primary)", marginBottom: "var(--space-5)" }}>{audience === "couple" ? l.couples.label : l.pricing.label}</p>
            <h2 className="ddp-display" style={{ fontSize: "clamp(2rem, 5vw, 3rem)", letterSpacing: "-0.045em", lineHeight: 1.05, color: "var(--foreground)", marginBottom: "var(--space-5)" }}>
              {audience === "couple" ? (lang === "nl" ? "Jullie planning bij elkaar." : "Your wedding in one place.") : l.pricing.title}
            </h2>
            <p style={{ fontSize: "var(--text-xl)", color: "var(--muted)", marginBottom: "3.5rem" }}>
              {audience === "couple" ? l.couples.sub : l.pricing.sub}
            </p>
          </ScrollReveal>

          <div className={`grid grid-cols-1 gap-4 items-start ${audience === "couple" ? "" : "md:grid-cols-2"}`} style={audience === "couple" ? { maxWidth: "420px", margin: "0 auto" } : undefined}>
            {audience === "couple" ? (
              <ScrollReveal delay={0}>
                <div className="ddp-card">
                  <div className="ddp-badge badge-rose mb-5">{l.pricing.couple.badge}</div>
                  <div style={{ fontSize: "2.75rem", fontWeight: 700, letterSpacing: "-0.04em", color: "var(--foreground)", lineHeight: 1, marginBottom: "4px" }}>{l.pricing.couple.price}</div>
                  <div style={{ fontSize: "var(--text-base)", color: "var(--muted)", marginBottom: "var(--space-8)" }}>{l.pricing.couple.subtext}</div>
                  <ul className="space-y-3 mb-7">
                    {l.pricing.couple.features.map((item) => (
                      <li key={item} className="flex items-center gap-2.5" style={{ fontSize: "var(--text-md)" }}>
                        <Check className="w-4 h-4 flex-shrink-0" style={{ color: "var(--success)" }} />
                        {item}
                      </li>
                    ))}
                  </ul>
                  <Link href="/aanmelden?type=couple" className="ddp-btn-primary" style={{ width: "100%", justifyContent: "center", padding: "0.75rem" }}>
                    {l.pricing.couple.cta}
                  </Link>
                </div>
              </ScrollReveal>
            ) : (
              <>
                <ScrollReveal delay={0}>
                  <div className="ddp-card">
                    <div className="ddp-badge badge-neutral mb-5">{l.pricing.vendorFree.badge}</div>
                    <div style={{ fontSize: "2.75rem", fontWeight: 700, letterSpacing: "-0.04em", color: "var(--foreground)", lineHeight: 1, marginBottom: "4px" }}>{l.pricing.vendorFree.price}</div>
                    <div style={{ fontSize: "var(--text-base)", color: "var(--muted)", marginBottom: "var(--space-8)" }}>{l.pricing.vendorFree.subtext}</div>
                    <ul className="space-y-3 mb-7">
                      {l.pricing.vendorFree.features.map((item) => (
                        <li key={item} className="flex items-center gap-2.5" style={{ fontSize: "var(--text-md)" }}>
                          <Check className="w-4 h-4 flex-shrink-0" style={{ color: "var(--success)" }} />
                          {item}
                        </li>
                      ))}
                    </ul>
                    <Link href="/aanmelden?type=vendor" className="ddp-btn-secondary" style={{ width: "100%", justifyContent: "center", padding: "0.75rem" }}>
                      {l.pricing.vendorFree.cta}
                    </Link>
                  </div>
                </ScrollReveal>

                <ScrollReveal delay={80}>
                  <div className="ddp-card relative overflow-hidden border-t-2" style={{ borderTopColor: "var(--gold)" }}>
                    <div style={{ position: "absolute", top: "1.25rem", right: "1.25rem", background: "var(--gold)", borderRadius: "999px", color: "var(--ink)", fontSize: "var(--text-2xs)", fontWeight: 700, padding: "3px 10px", letterSpacing: "0.05em" }}>
                      {l.pricing.popularBadge}
                    </div>
                    <div className="ddp-badge badge-premium mb-5">{l.pricing.premium.badge}</div>
                    <div style={{ fontSize: "2.75rem", fontWeight: 700, letterSpacing: "-0.04em", color: "var(--primary)", lineHeight: 1, marginBottom: "4px" }}>{l.pricing.premium.price}</div>
                    <div style={{ fontSize: "var(--text-base)", color: "var(--muted)", marginBottom: "var(--space-8)" }}>{l.pricing.premium.subtext}</div>
                    <ul className="space-y-3 mb-7">
                      {l.pricing.premium.features.map((item) => (
                        <li key={item} className="flex items-center gap-2.5" style={{ fontSize: "var(--text-md)", color: "var(--foreground)" }}>
                          <Check className="w-4 h-4 flex-shrink-0" style={{ color: "var(--primary-light)" }} />
                          {item}
                        </li>
                      ))}
                    </ul>
                    <Link href="/aanmelden?type=vendor" className="ddp-btn-gold" style={{ width: "100%", justifyContent: "center", padding: "0.75rem" }}>
                      {l.pricing.premium.cta}
                    </Link>
                  </div>
                </ScrollReveal>
              </>
            )}
          </div>
        </div>
      </section>

      {/* ── FAQ ──────────────────────────────────────────── */}
      <HomeEvents events={events} blogs={blogs} vendor={audience === "vendor"} />

      <section id="faq" className="px-5 pb-12 pt-16 md:pb-16 md:pt-24" style={{ background: "var(--background)" }}>
        <div style={{ maxWidth: "680px", margin: "0 auto" }}>
          <ScrollReveal>
            <p style={{ fontSize: "var(--text-sm)", fontWeight: 700, letterSpacing: "0.10em", textTransform: "uppercase", color: "var(--primary)", marginBottom: "var(--space-5)" }}>{l.faqSection.label}</p>
            <h2 className="ddp-display" style={{ fontSize: "clamp(2rem, 5vw, 3rem)", letterSpacing: "-0.045em", lineHeight: 1.05, color: "var(--foreground)", marginBottom: "var(--space-10)" }}>
              {l.faqSection.title}
            </h2>
          </ScrollReveal>
          <ScrollReveal delay={80}>
            <div style={{ background: "var(--sand)", borderRadius: "20px", padding: "0 1.75rem", border: "1px solid rgba(0,0,0,0.04)" }}>
              {l.faqSection[audience].map((faq) => (
                <FaqItem key={faq.q} q={faq.q} a={faq.a} />
              ))}
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* ── Afsluitende CTA ──────────────── */}
      <section className="ddp-light-panel relative overflow-hidden border-y border-border">
        <div style={{ position: "relative", zIndex: 1, width: "100%", maxWidth: "560px", margin: "0 auto", padding: "5rem 1.25rem", textAlign: "center" }}>
          <ScrollReveal>
            <h2 className="ddp-display" style={{ fontSize: "clamp(2.25rem, 6vw, 3.75rem)", letterSpacing: "-0.055em", lineHeight: 1.04, color: "var(--foreground)", marginBottom: "var(--space-7)" }}>
              {l.finalCta.title}
            </h2>
            <p style={{ fontSize: "var(--text-2xl)", color: "var(--muted)", marginBottom: "2.5rem", lineHeight: 1.6 }}>
              {l.finalCta.sub}
            </p>
            <div className="flex flex-wrap gap-3 justify-center">
              <Link href={`/aanmelden?type=${audience}`} className="ddp-btn-primary">
                {l.finalCta.ctaPrimary} <ArrowRight className="w-4 h-4" />
              </Link>
              <Link href="/leveranciers" className="ddp-btn-secondary">
                {l.finalCta.ctaSecondary}
              </Link>
            </div>
          </ScrollReveal>
        </div>
      </section>

      </main>

      {/* ── Footer ───────────────────────────────────────── */}
      <footer className="ddp-public-footer px-5 py-10">
        <div className="flex flex-col md:flex-row items-center justify-between gap-5" style={{ maxWidth: "clamp(1040px, 74vw, 1440px)", margin: "0 auto" }}>
          <div className="flex items-center gap-2">
            <Image src="/images/logo.svg" alt="DreamDay Platform" width={26} height={26} />
            <span style={{ fontWeight: 600, fontSize: "0.9rem", color: "var(--muted)", letterSpacing: "-0.02em" }}><BrandText>{l.footer.tagline}</BrandText></span>
          </div>
          <div className="flex flex-wrap justify-center gap-5">
            {l.footer.links.map((n) => (
              <a key={n.href} href={n.href} style={{ fontSize: "var(--text-base)", color: "var(--muted)", textDecoration: "none" }}>{n.label}</a>
            ))}
          </div>
          <p style={{ fontSize: "var(--text-sm)", color: "var(--muted)" }}>© 2026 <BrandText /></p>
        </div>
      </footer>
    </div>
  );
}
