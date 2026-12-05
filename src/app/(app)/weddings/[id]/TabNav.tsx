"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLang } from "@/components/LangProvider";

export default function TabNav({ id, isVendor = false, isAdmin = false, hideTeamTab = false, overviewHref = `/weddings/${id}` }: { id: string; isVendor?: boolean; isAdmin?: boolean; hideTeamTab?: boolean; overviewHref?: string }) {
  const pathname = usePathname();
  const { t } = useLang();
  const tb = t.tabs;

  const tabs = [
    { href: overviewHref,              label: tb.overview,   always: true },
    { href: `/weddings/${id}/tasks`,     label: tb.tasks,      always: true },
    { href: `/weddings/${id}/guests`,    label: tb.guests,     always: false },
    { href: `/weddings/${id}/budget`,    label: tb.budget,     always: true },
    { href: `/weddings/${id}/draaiboek`, label: tb.draaiboek,  always: true },
    { href: `/weddings/${id}/vendors`,   label: tb.vendors,    always: false },
    { href: `/weddings/${id}/team`,      label: tb.team,       always: !hideTeamTab },
    ...(isAdmin ? [
      { href: `/weddings/${id}/files`, label: "Bestanden", always: true },
      { href: `/weddings/${id}/messages`, label: "Bruiloftsberichten", always: true },
    ] : []),
  ].filter((tab) => tab.always || !isVendor);

  return (
    <div className="ddp-scroll-fade" style={{ marginBottom: "var(--space-9)" }}>
      <div
        className="flex gap-1.5 overflow-x-auto pb-0.5"
        style={{ scrollbarWidth: "none" }}
      >
        {tabs.map((tab) => {
          const isActive = pathname === tab.href;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={isActive ? "page" : undefined}
              className="flex-shrink-0 px-4 py-2 rounded-full font-medium whitespace-nowrap"
              style={{
                fontSize: "var(--text-base)",
                background: isActive ? "var(--ink)" : "rgba(0,0,0,0.05)",
                color: isActive ? "white" : "var(--muted)",
                letterSpacing: "-0.01em",
                transition: "background 180ms var(--ease-out), color 180ms var(--ease-out)",
              }}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
