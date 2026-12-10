"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { useLang } from "./LangProvider";
import RollingValue from "./RollingValue";
import SegmentedControl from "./SegmentedControl";
import SpatialOverlay from "./SpatialOverlay";
import { useIsNativeApp } from "@/lib/useIsNativeApp";
import { WEDDING_TIERS, EXAMPLE_WEDDINGS_PER_MONTH, HOURS_SAVED_PER_WEDDING, tierMonthlyPriceEur, tierAnnualPriceEur, tierLabel, type WeddingTier, type BillingInterval } from "@/lib/pricing";

export async function startCheckout(interval: BillingInterval, tier: WeddingTier, fallback: string) {
  const response = await fetch("/api/billing/checkout", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ interval, tier }),
  });
  const result = await response.json();
  if (!response.ok || !result.url) throw new Error(result.error || fallback);
  window.location.assign(result.url);
}

export function TierSlider({
  selectedTierIndex, setSelectedTierIndex, billingInterval, setBillingInterval, actionLabel, onAction, disabled, busy, dark = false,
}: {
  selectedTierIndex: number;
  setSelectedTierIndex: (i: number) => void;
  billingInterval: "month" | "year";
  setBillingInterval: (i: "month" | "year") => void;
  actionLabel: string;
  onAction: () => void;
  disabled: boolean;
  busy: boolean;
  dark?: boolean;
}) {
  const { t, lang } = useLang();
  const tv = t.vendorProfile;
  const tier = WEDDING_TIERS[selectedTierIndex];
  const monthly = tierMonthlyPriceEur(tier);
  const price = billingInterval === "year" ? tierAnnualPriceEur(tier) : monthly;
  // Altijd tonen als maandequivalent — ook bij jaarlijks — zodat het bedrag
  // per bruiloft consistent klein blijft en het jaarvoordeel (2 maanden
  // gratis) hier ook echt in doorwerkt.
  const perWeddingPerMonth = (price / (billingInterval === "year" ? 12 : 1)) / tier;
  const hoursPerMonth = HOURS_SAVED_PER_WEDDING * EXAMPLE_WEDDINGS_PER_MONTH;

  const textColor = dark ? "var(--ink-text)" : "var(--foreground)";
  const mutedColor = dark ? "var(--ink-muted)" : "var(--muted)";
  const mutedLightColor = dark ? "var(--ink-muted)" : "var(--muted-light)";

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1">
        <span style={{ fontSize: "var(--text-base)", fontWeight: 600, color: textColor }}>
          {tv.tierUpTo.replace("{n}", String(tierLabel(tier)))}
        </span>
        <span className="ddp-display ddp-changing-number" style={{ fontSize: "var(--text-4xl)", fontWeight: 700, color: "var(--gold-deep)" }}>
          <RollingValue text={`€${price}`} /><span style={{ fontSize: "var(--text-sm)", fontWeight: 500, color: mutedColor }}>/{billingInterval === "year" ? tv.perYear : tv.perMonth} {tv.exVat}</span>
        </span>
      </div>
      <input
        type="range"
        disabled={busy}
        aria-label={lang === "en" ? "Wedding capacity" : "Aantal bruiloften"}
        aria-valuetext={tv.tierUpTo.replace("{n}", String(tierLabel(tier)))}
        min={0}
        max={WEDDING_TIERS.length - 1}
        step={1}
        value={selectedTierIndex}
        onChange={(e) => setSelectedTierIndex(parseInt(e.target.value, 10))}
        className="ddp-range ddp-plan-range"
      />
      <div className="flex justify-between" style={{ fontSize: "var(--text-xs)", color: mutedLightColor, marginBottom: "var(--space-5)" }}>
        <span>10</span>
        <span>100+</span>
      </div>

      <p style={{ fontSize: "var(--text-sm)", color: mutedColor, marginBottom: "var(--space-1)" }}>
        {tv.perWeddingPerMonth.replace("{n}", perWeddingPerMonth.toFixed(2).replace(".", ","))}
      </p>
      <p style={{ fontSize: "var(--text-sm)", color: mutedColor, marginBottom: "var(--space-6)" }}>
        {tv.hoursSavedIntro.replace("{hours}", String(HOURS_SAVED_PER_WEDDING)).replace("{n}", String(EXAMPLE_WEDDINGS_PER_MONTH))}{" "}
        <strong style={{ color: textColor }}>{hoursPerMonth} {tv.hoursUnit}</strong>{" "}
        {tv.hoursSavedOutro}
      </p>

      <div className="flex flex-wrap items-center gap-2.5" style={{ marginBottom: "var(--space-5)" }}>
        <SegmentedControl value={billingInterval}>
          {(["month", "year"] as const).map(interval => (
            <button type="button" key={interval} disabled={busy} aria-pressed={billingInterval === interval}
              onClick={() => setBillingInterval(interval)}>{interval === "month" ? tv.monthly : tv.yearly}</button>
          ))}
        </SegmentedControl>
        <span style={{ fontSize: "var(--text-xs)", fontWeight: 600, color: "var(--gold-deep)" }}>{billingInterval === "year" ? tv.yearlyBadge : (lang === "en" ? "Choose annual billing for two months free." : "Kies voor jaarlijks en krijg twee maanden gratis.")}</span>
      </div>

      <button
        data-magnetic
        onClick={onAction}
        disabled={disabled}
        className="ddp-btn-gold"
        style={{ padding: "0.65rem 1.375rem", borderRadius: "var(--radius-full)", background: "var(--gold)", color: "var(--ink)", border: "none", cursor: disabled ? "not-allowed" : "pointer", fontSize: "var(--text-md)", fontWeight: 700, whiteSpace: "nowrap", opacity: disabled ? 0.6 : 1 }}
      >
        {busy && <span className="ddp-action-spinner" aria-hidden="true" />}
        {actionLabel}
      </button>
    </div>
  );
}

export default function PremiumUpgrade() {
  const { t, lang } = useLang();
  const tv = t.vendorProfile;
  const [open, setOpen] = useState(false);
  const [tierIndex, setTierIndex] = useState(0);
  const [interval, setInterval] = useState<BillingInterval>("month");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const isNativeApp = useIsNativeApp();
  if (isNativeApp) return null;
  async function purchase() {
    setBusy(true);
    setError("");
    try {
      await startCheckout(interval, WEDDING_TIERS[tierIndex], tv.billingConnectionError);
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : tv.billingConnectionError);
      setBusy(false);
    }
  }
  return <><button type="button" className="ddp-btn-gold" onClick={() => { setError(""); setOpen(true); }}>{tv.premiumUpgrade}</button>
    {open && createPortal(<SpatialOverlay onDismiss={() => setOpen(false)} className="fixed inset-0 z-[1100] grid place-items-center p-4">
      <section className="ddp-card max-h-[90dvh] w-full max-w-lg overflow-auto">
        <div className="mb-5 flex items-center justify-between gap-3"><h2>{tv.premiumUpgrade}</h2>
          <button type="button" className="ddp-btn-ghost" onClick={() => setOpen(false)}>{lang === "en" ? "Close" : "Sluiten"}</button></div>
        <TierSlider busy={busy} disabled={busy} selectedTierIndex={tierIndex} setSelectedTierIndex={setTierIndex}
          billingInterval={interval} setBillingInterval={setInterval} onAction={purchase} actionLabel={busy ? tv.loadingBtn : tv.upgradeAction} />
        {error && <p role="alert" className="mt-3 text-danger">{error}</p>}
      </section>
    </SpatialOverlay>, document.body)}
  </>;
}
