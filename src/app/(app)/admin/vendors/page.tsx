"use client";

import { LoadingSkeleton } from "@/components/Skeleton";
import PreferenceSwitch from "@/components/PreferenceSwitch";
import SearchField from "@/components/SearchField";

import { useState, useEffect, useCallback } from "react";
import { MODULE_LABELS, TOGGLEABLE_MODULE_KEYS, getVendorTypeConfig, type ModuleKey } from "@/lib/vendorTypeConfigs";
import VendorFeatureRequestsPanel from "./VendorFeatureRequestsPanel";
import { useLang } from "@/components/LangProvider";

type Vendor = { id: string; name: string; category: string; city: string | null; isPremium: boolean; userId: string | null; extraModules: string[] };

export default function AdminVendorsPage() {
  const { t, lang } = useLang();
  const tv = t.adminVendors;
  const CATEGORY_MAP = tv.categoryLabels;
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [moduleError, setModuleError] = useState("");
  const [cleaning, setCleaning] = useState(false);
  const [cleanupMsg, setCleanupMsg] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 350);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => { setPage(1); }, [debouncedSearch]);

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (debouncedSearch) params.set("search", debouncedSearch);
    params.set("page", String(page));
    const res = await fetch(`/api/admin/vendors?${params}`);
    const data = await res.json();
    setVendors(data.vendors ?? []);
    setTotal(data.total ?? 0);
    setLoading(false);
  }, [debouncedSearch, page]);

  useEffect(() => { load(); }, [load]);

  async function togglePremium(v: Vendor) {
    setBusyId(v.id);
    const res = await fetch(`/api/admin/vendors/${v.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPremium: !v.isPremium }),
    });
    if (res.ok) {
      setVendors((vs) => vs.map((x) => (x.id === v.id ? { ...x, isPremium: !v.isPremium } : x)));
    }
    setBusyId(null);
  }

  async function toggleExtraModule(v: Vendor, key: string) {
    const next = v.extraModules.includes(key) ? v.extraModules.filter((m) => m !== key) : [...v.extraModules, key];
    setBusyId(v.id);
    setModuleError("");
    try {
      const res = await fetch(`/api/admin/vendors/${v.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ extraModules: next }),
      });
      if (!res.ok) throw new Error();
      setVendors(vs => vs.map(x => x.id === v.id ? { ...x, extraModules: next } : x));
    } catch {
      setModuleError(lang === "en" ? "Could not save dashboard functions." : "Dashboardfuncties opslaan mislukt.");
    } finally {
      setBusyId(null);
    }
  }

  async function cleanupDuplicatePhotos() {
    setCleaning(true);
    setCleanupMsg("");
    try {
      const res = await fetch("/api/admin/cleanup-duplicate-photos", { method: "POST" });
      const data = await res.json();
      if (res.ok) {
        setCleanupMsg(
          data.cleared === 0
            ? tv.cleanupNoneFound
            : tv.cleanupDone.replace("{n}", String(data.cleared)).replace("{s}", data.cleared === 1 ? "" : "s")
        );
        load();
      } else {
        setCleanupMsg(data.error ?? tv.cleanupError);
      }
    } finally {
      setCleaning(false);
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / 40));

  return (
    <div className="ddp-workspace p-8 max-w-4xl mx-auto">
      <h1 className="ddp-display mb-1" style={{ letterSpacing: "-0.01em", color: "var(--foreground)" }}>
        {tv.title}
      </h1>
      <p className="text-sm mb-4" style={{ color: "var(--muted)" }}>
        {tv.subtitle}
      </p>

      <VendorFeatureRequestsPanel />

      <div className="mb-6">
        <button onClick={cleanupDuplicatePhotos} disabled={cleaning} className="ddp-btn-secondary">
          {cleaning ? tv.cleanupBusy : tv.cleanupBtn}
        </button>
        <p className="text-xs mt-1.5" style={{ color: "var(--muted)" }}>
          {tv.cleanupNote}
        </p>
        {cleanupMsg && <p className="text-xs mt-1.5" style={{ color: "var(--gold-deep)", fontWeight: 600 }}>{cleanupMsg}</p>}
      </div>

      <SearchField className="max-w-sm mb-4" value={search} onChange={setSearch} placeholder={tv.searchPlaceholder} />

      {moduleError && <p role="alert">{moduleError}</p>}
      {loading ? (
        <LoadingSkeleton layout="cards" label={tv.loading} />
      ) : vendors.length === 0 ? (
        <p className="text-sm" style={{ color: "var(--muted)" }}>{tv.noneFound}</p>
      ) : (
        <>
          <div style={{ borderTop: "1px solid var(--border)" }}>
            {vendors.map((v) => {
              const config = getVendorTypeConfig(v.category);
              const grantable = TOGGLEABLE_MODULE_KEYS.filter((key) => !(config.modules ?? []).includes(key));
              return (
                <div key={v.id}>
                  <div className="dash-row">
                    <div className="flex-1 min-w-0">
                      <div className="ddp-display text-sm truncate" style={{ fontWeight: 700 }}>{v.name}</div>
                      <div className="text-xs mt-0.5" style={{ color: "var(--muted)" }}>
                        {(CATEGORY_MAP as Record<string, string>)[v.category] ?? v.category}{v.city ? ` · ${v.city}` : ""}{!v.userId ? ` · ${tv.noAccountSuffix}` : ""}
                      </div>
                    </div>
                    <button
                      onClick={() => setExpandedId(expandedId === v.id ? null : v.id)}
                      className="text-xs flex-shrink-0"
                      style={{ fontWeight: 600, color: "var(--muted)" }}
                    >
                      {tv.featuresBtn} {expandedId === v.id ? "▲" : "▼"}
                    </button>
                    <button
                      onClick={() => togglePremium(v)}
                      disabled={busyId !== null}
                      className="text-sm flex-shrink-0"
                      style={{ fontWeight: 700, color: v.isPremium ? "var(--gold-deep)" : "var(--muted)", opacity: busyId === v.id ? 0.5 : 1 }}
                    >
                      {v.isPremium ? tv.featuredLabel : tv.markFeaturedLabel}
                    </button>
                  </div>
                  {expandedId === v.id && (
                    <div style={{ padding: "0.75rem 0.5rem 1.25rem", background: "var(--surface-2)" }}>
                      {grantable.length === 0 ? (
                        <p className="text-xs" style={{ color: "var(--muted)" }}>{tv.noExtraFeatures}</p>
                      ) : (
                        <div className="grid sm:grid-cols-2 gap-x-4 gap-y-1.5">
                          {grantable.map((key) => (
                            <label key={key} className="flex items-center gap-2 text-xs cursor-pointer">
                              <PreferenceSwitch
                                label={MODULE_LABELS[key as ModuleKey] ?? key}
                                disabled={busyId !== null}
                                checked={v.extraModules.includes(key)}
                                onChange={() => toggleExtraModule(v, key)}
                              />
                              {MODULE_LABELS[key as ModuleKey] ?? key}
                            </label>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between mt-6 pt-4" style={{ borderTop: "1px solid var(--border)" }}>
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                style={{ fontSize: "var(--text-base)", fontWeight: 600, color: page <= 1 ? "var(--muted-light)" : "var(--ink-text)" }}
              >
                {tv.prevBtn}
              </button>
              <span style={{ fontSize: "var(--text-base)", color: "var(--muted)" }}>
                {tv.pageLabel.replace("{page}", String(page)).replace("{total}", String(totalPages)).replace("{n}", String(total))}
              </span>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                style={{ fontSize: "var(--text-base)", fontWeight: 600, color: page >= totalPages ? "var(--muted-light)" : "var(--ink-text)" }}
              >
                {tv.nextBtn}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
