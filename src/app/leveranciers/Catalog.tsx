"use client";

import { useState, useEffect, useCallback, lazy, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import ShieldAvatar from "@/components/ShieldAvatar";
import VendorContactButton from "@/components/messaging/VendorContactButton";
import { Search, X, LayoutGrid, Map } from "lucide-react";
import { useLang } from "@/components/LangProvider";
import type { WeddingEventSummary } from "@/lib/wedding-events";

const VendorMap = lazy(() => import("@/components/VendorMap"));

import { CATEGORY_VALUES } from "@/lib/catalog-categories";
import type { listCatalogVendors } from "@/lib/catalog";

type Vendor = {
  id: string;
  name: string;
  category: string;
  description?: string | null;
  isPremium: boolean;
  canChat?: boolean;
  coverPhotoUrl?: string | null;
  city?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  priceFrom?: number | null;
  specializations?: string[];
  avgResponseMinutes?: number | null;
};

export default function Catalog({ initialResults, initialCategory, initialEvent }: {
  initialResults: Awaited<ReturnType<typeof listCatalogVendors>> | null;
  initialCategory: string;
  initialEvent: string;
}) {
  const { t, lang, toggle } = useLang();
  const vc = t.vendorCatalog;
  const CATEGORIES = CATEGORY_VALUES.map((value) => ({ value, label: vc.categories[value] }));
  const CATEGORY_MAP = Object.fromEntries(CATEGORIES.map((c) => [c.value, c.label]));

  // Geen garantie op beschikbaarheid (die kan per moment wijzigen), wel een
  // indicatie hoe snel deze leverancier normaal reageert op een eerste bericht.
  function responseTimeLabel(minutes: number): string {
    if (minutes < 60) return vc.responseWithinHour;
    const hours = Math.round(minutes / 60);
    if (hours < 24) return vc.responseWithinHours.replace("{n}", String(hours));
    const days = Math.round(hours / 24);
    return days === 1 ? vc.responseWithinDay : vc.responseWithinDays.replace("{n}", String(days));
  }

  const searchParams = useSearchParams();
  const [vendors, setVendors] = useState<Vendor[]>(initialResults?.vendors ?? []);
  const [total, setTotal] = useState(initialResults?.total ?? 0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(60);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const requestedCategory = searchParams.get("category");
  const [category, setCategory] = useState(() => CATEGORY_VALUES.find(value => value === requestedCategory) ?? "");
  const event = searchParams.get("evenement") ?? "";
  const [events, setEvents] = useState<WeddingEventSummary[]>([]);
  const [failed, setFailed] = useState(false);
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [view, setView] = useState<"list" | "map">("list");
  const [loggedIn, setLoggedIn] = useState(false);
  const [mapVendors, setMapVendors] = useState<Vendor[]>([]);
  const [mapLoading, setMapLoading] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 350);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setLoggedIn(Boolean(d?.user)))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/evenementen", { signal: controller.signal }).then(res => res.ok ? res.json() : null)
      .then(data => { if (!controller.signal.aborted && data) setEvents(data.events); }).catch(() => {});
    return () => controller.abort();
  }, []);

  // Terug naar pagina 1 zodra filters wijzigen
  useEffect(() => { setPage(1); }, [category, debouncedSearch, event]);

  const load = useCallback(async (signal: AbortSignal) => {
    if (!category && !event) return;
    if (initialResults && initialCategory === category && initialEvent === event && !debouncedSearch && page === 1) {
      setVendors(initialResults.vendors);
      setTotal(initialResults.total);
      setFailed(false);
      setLoading(false);
      return;
    }
    setLoading(true);
    setFailed(false);
    const params = new URLSearchParams({ category, page: String(page) });
    if (event) params.set("evenement", event);
    if (debouncedSearch) params.set("search", debouncedSearch);
    try {
      const res = await fetch(`/api/catalogus?${params}`, { signal });
      if (!res.ok) throw new Error();
      const data = await res.json();
      if (signal.aborted) return;
      setVendors(data.vendors ?? []);
      setTotal(data.total ?? 0);
      setPageSize(data.pageSize ?? 60);
    } catch {
      if (!signal.aborted) setFailed(true);
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, [category, debouncedSearch, event, page, initialCategory, initialEvent, initialResults]);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  // Kaartweergave toont alle matches over elke pagina heen, niet alleen de
  // huidige pagina van 60 — daarom een apart, ongepagineerd verzoek.
  useEffect(() => {
    if (view !== "map" || (!category && !event)) return;
    const controller = new AbortController();
    setMapLoading(true);
    const params = new URLSearchParams({ category, all: "1" });
    if (event) params.set("evenement", event);
    if (debouncedSearch) params.set("search", debouncedSearch);
    fetch(`/api/catalogus?${params}`, { signal: controller.signal })
      .then(r => r.ok ? r.json() : Promise.reject())
      .then(data => { if (!controller.signal.aborted) setMapVendors(data.vendors ?? []); })
      .catch(() => { if (!controller.signal.aborted) setMapVendors([]); })
      .finally(() => { if (!controller.signal.aborted) setMapLoading(false); });
    return () => controller.abort();
  }, [view, category, debouncedSearch, event]);

  function chooseCategory(next: typeof category) {
    setLoading(Boolean(next || event));
    setCategory(next);
    setPage(1);
    setView("list");
  }

  function chooseEvent(id: string) {
    const url = new URL(window.location.href);
    if (id) url.searchParams.set("evenement", id);
    else url.searchParams.delete("evenement");
    window.history.replaceState(null, "", url);
    setPage(1);
  }

  const hasFilter = Boolean(search);
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  // Premium eerst binnen deze pagina
  const sorted = [...vendors].sort((a, b) => Number(b.isPremium) - Number(a.isPremium));

  return (
    <div className="min-h-screen" style={{ background: "var(--background)" }}>

      {/* ── Hero ─────────────────────────────────────── */}
      <div className="ddp-light-panel border-b border-border" style={{ padding: "1.5rem 1.25rem 2.5rem" }}>
        <div style={{ maxWidth: "1040px", margin: "0 auto" }}>

          {/* Top bar */}
          <div className="flex items-center justify-between mb-8" style={{ gap: "var(--space-5)" }}>
            <Link href="/" className="inline-flex items-center gap-2" style={{ minWidth: 0 }}>
              <Image src="/images/logo.svg" alt="" width={24} height={24} style={{ flexShrink: 0 }} />
              <span style={{ fontWeight: 700, fontSize: "0.9rem", letterSpacing: "-0.02em", color: "var(--ink-text)", whiteSpace: "nowrap" }}>
                DreamDay<span style={{ color: "var(--gold-deep)" }}> Platform</span>
              </span>
            </Link>
            <div className="flex items-center gap-3 flex-shrink-0">
              <button
                onClick={toggle}
                style={{ color: "var(--ink-muted)", fontSize: "var(--text-base)", fontWeight: 600, background: "none", border: "none", cursor: "pointer" }}
              >
                {t.common.switchLang}
              </button>
              {loggedIn ? (
                <Link href="/dashboard" className="ddp-btn-gold" style={{ background: "var(--gold)", color: "var(--ink)", fontWeight: 700, fontSize: "var(--text-base)", padding: "0.45rem 1.125rem", borderRadius: "var(--radius-full)", whiteSpace: "nowrap" }}>
                  {vc.profile}
                </Link>
              ) : (
                <Link href="/login" style={{ color: "var(--ink-text)", fontSize: "var(--text-base)", fontWeight: 600, padding: "0.45rem 0.875rem", whiteSpace: "nowrap" }}>
                  {vc.login}
                </Link>
              )}
            </div>
          </div>

          <p className="ddp-section-label mb-2" style={{ color: "var(--gold-deep)" }}>{vc.label}</p>
          <h1 className="ddp-display" style={{ letterSpacing: "-0.02em", lineHeight: 1.12, color: "var(--ink-text)", marginBottom: "var(--space-4)" }}>
            {vc.heading}
          </h1>
          <p style={{ fontSize: "var(--text-lg)", color: "var(--ink-muted)", maxWidth: "440px", lineHeight: 1.6 }}>
            {vc.sub}
          </p>


        </div>
      </div>

      {/* ── Category selection ──────────────────────────── */}
      <div className="mx-auto max-w-[1440px] px-5 pt-6">
        {(events.length > 0 || event) && <label className="mb-5 grid max-w-sm gap-1 text-sm">
          {lang === "en" ? "Event" : "Evenement"}
          <select className="ddp-select min-w-0" value={event} onChange={e => chooseEvent(e.target.value)}>
            <option value="">{lang === "en" ? "All events" : "Alle evenementen"}</option>
            {event && !events.some(item => item.id === event) && <option value={event}>{lang === "en" ? "Selected event" : "Geselecteerd evenement"}</option>}
            {[...events].reverse().map(item => <option key={item.id} value={item.id}>{item.title} · {item.startsOn.slice(0, 4)}</option>)}
          </select>
        </label>}
        <h2 className="ddp-display mb-4 text-xl">{lang === "en" ? "Choose a vendor type" : "Kies een leverancierssoort"}</h2>
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map(c => (
            <Link key={c.value} prefetch={false} aria-current={category === c.value ? "page" : undefined}
              href={{ pathname: "/leveranciers", query: { ...(event && { evenement: event }), ...(category !== c.value && { category: c.value }) } }}
              onNavigate={e => {
                e.preventDefault();
                const next = category === c.value ? "" : c.value;
                const url = new URL(window.location.href);
                if (next) url.searchParams.set("category", next);
                else url.searchParams.delete("category");
                window.history.replaceState(null, "", url);
                chooseCategory(next);
              }}
              className={category === c.value ? "ddp-btn-primary" : "ddp-btn-secondary"}>
              {c.label}
            </Link>
          ))}
        </div>
      </div>

      {/* ── Results ──────────────────────────────────── */}
      {(category || event) && <div className="mx-auto max-w-[1440px] px-5 pb-16 pt-7">

          {/* Search bar */}
          <div className="flex gap-3 mb-5 flex-wrap items-center">
            <div className="ddp-search" style={{ flex: "1 1 240px", maxWidth: "420px", minWidth: 0 }}>
              <Search />
              <input
                type="text"
                aria-label={vc.searchPlaceholder}
                placeholder={vc.searchPlaceholder}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{ padding: "0.7rem 1rem 0.7rem 2.5rem", fontSize: "var(--text-lg)" }}
              />
            </div>
            {hasFilter && (
              <button
                onClick={() => { setSearch(""); }}
                className="flex items-center gap-1.5"
                style={{ background: "transparent", border: "1px solid var(--ink-line)", color: "var(--ink-text)", borderRadius: "var(--radius-full)", padding: "0.6rem 1.125rem", fontSize: "var(--text-base)", fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap" }}
              >
                <X className="w-3.5 h-3.5" /> {vc.clearAll}
              </button>
            )}
          </div>

        {/* Results header */}
        {!loading && vendors.length > 0 && (
          <div className="flex items-center justify-between mb-4" style={{ gap: "var(--space-5)" }}>
            <p style={{ fontSize: "var(--text-md)", color: "var(--muted)", minWidth: 0 }}>
              <span style={{ fontWeight: 600, color: "var(--foreground)" }}>{total}</span>{" "}
              {total === 1 ? vc.resultsCount : vc.resultsCountPlural}
              {category && ` · ${CATEGORY_MAP[category] ?? category}`}
              {totalPages > 1 && ` · ${vc.page} ${page}/${totalPages}`}
            </p>
            <div style={{ display: "flex", border: "1px solid var(--border)", borderRadius: "var(--radius-sm)", overflow: "hidden", flexShrink: 0 }}>
              <button
                onClick={() => setView("list")}
                aria-label={vc.listView}
                style={{ padding: "0.4rem 0.7rem", background: view === "list" ? "var(--ink)" : "transparent", color: view === "list" ? "white" : "var(--muted)", border: "none", cursor: "pointer", display: "flex", alignItems: "center" }}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setView("map")}
                aria-label={vc.mapView}
                style={{ padding: "0.4rem 0.7rem", background: view === "map" ? "var(--ink)" : "transparent", color: view === "map" ? "white" : "var(--muted)", border: "none", cursor: "pointer", display: "flex", alignItems: "center" }}
              >
                <Map className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {failed && !loading ? (
          <p role="alert" className="py-12 text-center text-muted">
            {lang === "en" ? "Vendor results could not be loaded." : "De leveranciers konden niet worden geladen."}
          </p>
        ) : loading ? (
          <div style={{ textAlign: "center", padding: "5rem 0", color: "var(--muted)" }}>
            <p style={{ fontSize: "var(--text-lg)" }}>{vc.loading}</p>
          </div>
        ) : vendors.length === 0 ? (
          <div style={{ textAlign: "center", padding: "5rem 0" }}>
            <h3 className="ddp-display" style={{ fontSize: "var(--text-3xl)", marginBottom: "var(--space-3)", color: "var(--foreground)" }}>{vc.noneFound}</h3>
            <p style={{ fontSize: "var(--text-lg)", color: "var(--muted)", marginBottom: "var(--space-8)" }}>
              {vc.noneFoundSub}
            </p>
            <button onClick={() => { setSearch(""); }} className="ddp-btn-secondary">
              {vc.clearAll}
            </button>
          </div>
        ) : view === "map" ? (
          mapLoading ? (
            <div style={{ height: "480px", display: "flex", alignItems: "center", justifyContent: "center", background: "var(--sand)", borderRadius: "var(--radius-lg)" }}>
              <p style={{ color: "var(--muted)" }}>{vc.mapLoading}</p>
            </div>
          ) : (
            <Suspense fallback={
              <div style={{ height: "480px", display: "flex", alignItems: "center", justifyContent: "center", background: "var(--sand)", borderRadius: "var(--radius-lg)" }}>
                <p style={{ color: "var(--muted)" }}>{vc.mapLoading}</p>
              </div>
            }>
              {mapVendors.length > 0
                ? <VendorMap vendors={mapVendors} />
                : <p className="py-12 text-center text-muted">
                    {lang === "en" ? "No premium vendors with a map location found." : "Geen premium leveranciers met een kaartlocatie gevonden."}
                  </p>}
            </Suspense>
          )
        ) : (
          <>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3 ddp-vendor-results">
              {sorted.map((v) => <VendorRow key={v.id} vendor={v} showCategory={!category} categoryMap={CATEGORY_MAP} responseTimeLabel={responseTimeLabel} recommendedLabel={vc.recommended} priceFromLabel={vc.priceFrom} onRequestLabel={vc.onRequest} />)}
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-between mt-6 pt-4" style={{ borderTop: "1px solid var(--border)" }}>
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  style={{ fontSize: "var(--text-base)", fontWeight: 600, color: page <= 1 ? "var(--muted-light)" : "var(--foreground)", cursor: page <= 1 ? "default" : "pointer" }}
                >
                  {vc.prevPage}
                </button>
                <span style={{ fontSize: "var(--text-base)", color: "var(--muted)" }}>{vc.pageOf} {page} / {totalPages}</span>
                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                  style={{ fontSize: "var(--text-base)", fontWeight: 600, color: page >= totalPages ? "var(--muted-light)" : "var(--foreground)", cursor: page >= totalPages ? "default" : "pointer" }}
                >
                  {vc.nextPage}
                </button>
              </div>
            )}
          </>
        )}
      </div>}
    </div>
  );
}

function VendorRow({ vendor, showCategory, categoryMap, responseTimeLabel, recommendedLabel, priceFromLabel, onRequestLabel }: {
  vendor: Vendor; showCategory: boolean; categoryMap: Record<string, string>;
  responseTimeLabel: (minutes: number) => string; recommendedLabel: string; priceFromLabel: string; onRequestLabel: string;
}) {
  const catLabel = categoryMap[vendor.category] ?? vendor.category;
  const meta = [vendor.city, showCategory ? catLabel : null].filter(Boolean).join(" · ");

  return (
    <article className={`vcat-row${vendor.isPremium ? " premium" : ""}`}>
      <Link prefetch={false} href={`/leveranciers/${vendor.id}`} aria-label={vendor.name} className="self-center">
        <ShieldAvatar photoUrl={vendor.coverPhotoUrl} clipId={vendor.id} size={52} />
      </Link>

      <div style={{ minWidth: 0 }}>
        {vendor.isPremium && (
          <div style={{ fontSize: "var(--text-2xs)", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: "var(--gold-deep)", marginBottom: "1px" }}>
            {recommendedLabel}
          </div>
        )}
        <Link prefetch={false} href={`/leveranciers/${vendor.id}`} className="vcat-name">{vendor.name}</Link>
        {meta && <div className="vcat-meta">{meta}</div>}
      </div>

      <div className="vcat-desc">
        {vendor.description && <p className="line-clamp-3 whitespace-pre-line break-words">{vendor.description}</p>}
        {vendor.isPremium && vendor.specializations && vendor.specializations.length > 0 && (
          <div style={{ marginTop: "var(--space-1)", fontSize: "var(--text-sm)", color: "var(--gold-deep)" }}>
            {vendor.specializations.join(" · ")}
          </div>
        )}
        {vendor.avgResponseMinutes != null && (
          <div style={{ marginTop: "var(--space-1)", fontSize: "var(--text-sm)", color: "var(--muted)" }}>
            {responseTimeLabel(vendor.avgResponseMinutes)}
          </div>
        )}
      </div>

      <div className="vcat-price">
        {vendor.priceFrom != null ? (
          <>
            <div className="label">{priceFromLabel}</div>
            <div className="amount">€{vendor.priceFrom.toLocaleString("nl-NL")}</div>
          </>
        ) : (
          <div className="label" style={{ fontSize: "var(--text-xs)" }}>{onRequestLabel}</div>
        )}
        {vendor.canChat && (
          <VendorContactButton vendorId={vendor.id} name={vendor.name} photoUrl={vendor.coverPhotoUrl} iconOnly />
        )}
      </div>
    </article>
  );
}
