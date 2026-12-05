"use client";

import Link from "next/link";
import { Check } from "lucide-react";
import { useLang } from "@/components/LangProvider";

export type CoupleSetup = {
  weddingId: string;
  hasBudget: boolean;
  hasTasks: boolean;
  hasGuests: boolean;
  hasVendors: boolean;
  hasDraaiboek: boolean;
};
export default function CoupleSetupChecklist({ setup }: { setup: CoupleSetup }) {
  const { t } = useLang();
  // Alleen échte, controleerbare acties tellen als voltooid.
  const dp = t.dashboardPage;
  const steps: { key: string; label: string; sub: string; done: boolean; href?: string }[] = [
    { key: "wedding", label: dp.stepWeddingLabel, sub: dp.stepWeddingSub, done: true },
    { key: "budget", label: dp.stepBudgetLabel, sub: dp.stepBudgetSub, done: setup.hasBudget, href: `/weddings/${setup.weddingId}/budget` },
    { key: "tasks", label: dp.stepTasksLabel, sub: dp.stepTasksSub, done: setup.hasTasks, href: `/weddings/${setup.weddingId}/tasks` },
    { key: "guests", label: dp.stepGuestsLabel, sub: dp.stepGuestsSub, done: setup.hasGuests, href: `/weddings/${setup.weddingId}/guests` },
    { key: "vendors", label: dp.stepVendorsLabel, sub: dp.stepVendorsSub, done: setup.hasVendors, href: "/dream-team" },
    { key: "draaiboek", label: dp.stepDraaiboekLabel, sub: dp.stepDraaiboekSub, done: setup.hasDraaiboek, href: `/weddings/${setup.weddingId}/draaiboek` },
  ];

  const doneCount = steps.filter((s) => s.done).length;
  if (doneCount === steps.length) return null;

  return (
    <section className="mb-8">
      <div className="flex items-baseline justify-between mb-2 gap-3 flex-wrap">
        <h2 className="dash-section-title">{dp.preparationTitle}</h2>
        <span className="text-sm" style={{ color: "var(--muted)" }}>
          {dp.startedOfTotal.split("{done}")[0]}
          <strong style={{ color: "var(--foreground)" }}>{doneCount}</strong>
          {dp.startedOfTotal.split("{done}")[1].replace("{total}", String(steps.length))}
        </span>
      </div>
      <div className="h-1 rounded-full overflow-hidden mb-1" style={{ background: "var(--border)" }}>
        <div className="h-full rounded-full" style={{ width: `${(doneCount / steps.length) * 100}%`, background: "var(--gold)", transition: "width 500ms var(--ease-out)" }} />
      </div>
      <div style={{ borderBottom: "1px solid var(--border)" }}>
        {steps.map((step) => {
          const inner = (
            <>
              <span
                className="flex items-center justify-center flex-shrink-0"
                style={{ width: "20px", height: "20px", borderRadius: "50%", border: step.done ? "none" : "1.5px solid var(--border)", background: step.done ? "var(--gold)" : "transparent" }}
              >
                {step.done && <Check className="w-3 h-3" style={{ color: "var(--ink)" }} />}
              </span>
              <span className="flex-1 min-w-0">
                <span className="block text-sm" style={{ fontWeight: step.done ? 500 : 600, color: step.done ? "var(--muted-light)" : "var(--foreground)" }}>
                  {step.label}
                </span>
                {!step.done && (
                  <span className="block text-xs mt-0.5" style={{ color: "var(--muted)" }}>{step.sub}</span>
                )}
              </span>
              {!step.done && (
                <span className="flex-shrink-0 text-sm" style={{ color: "var(--gold-deep)", fontWeight: 600 }}>
                  →
                </span>
              )}
            </>
          );

          if (step.done) {
            return <div key={step.key} className="dash-row">{inner}</div>;
          }
          return (
            <Link key={step.key} href={step.href!} className="dash-row">
              {inner}
            </Link>
          );
        })}
      </div>
    </section>
  );
}
