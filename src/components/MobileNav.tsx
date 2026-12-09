"use client";

import SpatialOverlay from "@/components/SpatialOverlay";
import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import type { SessionUser } from "@/lib/session";
import {
  LogOut, X, Globe, MessageCircle, Home, CalendarClock, Users, CheckSquare,
  MoreHorizontal, User as UserIcon, Inbox, CalendarRange, ShieldCheck,
} from "lucide-react";
import { groupNavigation } from "@/lib/navigation-groups";
import { useLang } from "./LangProvider";
import { useUnreadDmCount, formatUnreadBadge } from "@/lib/useUnreadDmCount";

const ROLE_LABELS: Record<string, string> = {
  admin: "Admin",
  planner: "Weddingplanner",
  team_member: "Teamlid",
  couple: "Bruidspaar",
};

type BottomTab = { key: string; href: string; label: string; icon: React.ElementType };

// Vaste onderbalk van 5 items per rol — "Meer" opent altijd hetzelfde
// volledige menu-overlay. Bruidspaar en staff (planner/teamlid/leverancier)
// delen dezelfde 4+1-structuur; alleen de doelpagina's van "Mijn
// bruiloften" en "Profiel" verschillen tussen leverancier en planner.
function getBottomTabs(user: SessionUser, taskHref?: string): BottomTab[] {
  if (user.role === "couple") {
    return [
      { key: "dashboard", href: "/dashboard", label: "Dashboard", icon: Home },
      { key: "draaiboek", href: "/draaiboek", label: "Draaiboek", icon: CalendarClock },
      { key: "dreamteam", href: "/dream-team", label: "Dream Team", icon: ShieldCheck },
      ...(taskHref ? [{ key: "taken", href: taskHref, label: "Taken", icon: CheckSquare }] : []),
    ];
  }
  if (user.role === "admin") {
    return [
      { key: "dashboard", href: "/dashboard", label: "Dashboard", icon: Home },
      { key: "weddings", href: "/weddings", label: "Bruiloften", icon: CalendarRange },
      { key: "accounts", href: "/admin/accounts", label: "Accounts", icon: Users },
      { key: "verzoeken", href: "/admin/vendors", label: "Verzoeken", icon: Inbox },
    ];
  }
  // planner, team_member, vendor (incl. weddingplanner-categorie)
  const isVendor = user.role === "vendor";
  return [
    { key: "dashboard", href: "/dashboard", label: "Dashboard", icon: Home },
    { key: "weddings", href: isVendor ? "/mijn-bruiloften" : "/weddings", label: "Mijn bruiloften", icon: CalendarRange },
    { key: "profiel", href: isVendor ? "/leveranciers/mijn-profiel" : "/instellingen", label: "Profiel", icon: UserIcon },
    { key: "aanvragen", href: "/dm", label: isVendor ? "Aanvragen" : "Berichten", icon: Inbox },
  ];
}

export default function MobileNav({ user, taskWeddingId }: { user: SessionUser; taskWeddingId?: string }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const weddingId = pathname.match(/^\/weddings\/([^/]+)/)?.[1] ?? taskWeddingId;
  const taskHref = weddingId && !["new", "wizard"].includes(weddingId) ? `/weddings/${weddingId}/tasks` : undefined;
  const guestsHref = taskHref && user.role !== "vendor" ? taskHref.replace(/tasks$/, "guests") : "/guests";
  const router = useRouter();
  const { t, toggle, lang } = useLang();
  const n = t.nav;
  const unreadCount = useUnreadDmCount();

  const NAV_ITEMS = [
    { href: "/dashboard",                  label: n.dashboard,         roles: ["admin", "planner", "team_member", "couple", "vendor"] },
    { href: "/weddings",                   label: n.weddings,          roles: ["admin", "planner", "team_member"] },
    ...(taskHref ? [{ href: taskHref, label: n.myTasks, roles: ["planner", "team_member", "couple", "vendor"] }] : []),
    { href: guestsHref,                     label: n.guests,            roles: ["planner", "team_member", "couple"] },
    { href: "/budget",                     label: n.budget,            roles: ["planner", "team_member"] },
    { href: "/dm",                         label: "Berichten",         roles: ["planner", "team_member", "couple", "vendor"] },
    { href: "/draaiboek",                  label: "Draaiboek",         roles: ["planner", "team_member", "couple"] },
    { href: "/dream-team",                 label: "Dream Team",        roles: ["couple"] },
    { href: "/vendors",                    label: "Onze leveranciers", roles: ["planner", "team_member"] },
    { href: "/leveranciers",               label: "Catalogus",         roles: ["planner", "couple"] },
    { href: "/leveranciers/mijn-profiel",  label: "Mijn profiel",      roles: ["vendor"] },
    { href: "/mijn-bruiloften",            label: "Mijn bruiloften",   roles: ["vendor"] },
    { href: "/leveranciers/analytics",     label: "Analytisch overzicht", roles: ["vendor"] },
    { href: "/instellingen",               label: "Instellingen",      roles: ["admin", "planner", "team_member", "couple", "vendor"] },
    { href: "/admin",                      label: n.admin,             roles: ["admin"] },
    { href: "/admin/evenementen",         label: "Evenementen",        roles: ["admin"] },
  ];

  const bottomTabs = getBottomTabs(user, taskHref);
  const selectedTab = bottomTabs.findIndex(tab =>
    pathname === tab.href || pathname.startsWith(tab.href + "/") ||
    (tab.key === "draaiboek" && pathname === `/weddings/${weddingId}/draaiboek`) ||
    (tab.key === "dashboard" && user.role === "couple" && pathname === `/weddings/${weddingId}`)
  );
  const activeIndex = open ? bottomTabs.length : selectedTab;
  const bottomHrefs = new Set(bottomTabs.map((t) => t.href));
  // "Meer" toont alles wat niet al als eigen knop in de onderbalk staat.
  const visibleItems = NAV_ITEMS.filter((i) => i.roles.includes(user.role) && !bottomHrefs.has(i.href));
  const initials = user.name.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  const roleLabel = ROLE_LABELS[user.role] ?? user.vendorType ?? "Leverancier";

  async function handleLogout() {
    setOpen(false);
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    /* Only visible on mobile — hidden on md+ via CSS in globals.css */
    <div className="ddp-mobile-header">

      {/* ── Top bar ── */}
      <header
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 1rem",
          height: "56px",
          background: "var(--glass)",
          backdropFilter: "var(--glass-blur)",
          WebkitBackdropFilter: "var(--glass-blur)",
          borderBottom: "1px solid var(--border)",
          position: "sticky",
          top: 0,
          zIndex: 40,
        }}
      >
        <Link
          href="/dashboard"
          style={{ display: "flex", alignItems: "center", gap: "8px", textDecoration: "none" }}
        >
          <Image src="/images/logo.svg" alt="DreamDay Platform" width={30} height={30} style={{ flexShrink: 0 }} />
          <span
            style={{
              fontWeight: 700,
              fontSize: "15px",
              letterSpacing: "-0.03em",
              color: "var(--foreground)",
            }}
          >
            DreamDay
          </span>
        </Link>

        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <Link
            href="/dm"
            style={{
              position: "relative",
              width: "var(--tap-target-min)",
              height: "var(--tap-target-min)",
              borderRadius: "10px",
              background: "var(--surface-2)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
            aria-label="Berichten"
          >
            <MessageCircle style={{ width: "19px", height: "19px", color: "var(--foreground)" }} />
            {unreadCount > 0 && (
              <span
                style={{
                  position: "absolute",
                  top: "-3px",
                  right: "-3px",
                  minWidth: "17px",
                  height: "17px",
                  padding: "0 4px",
                  borderRadius: "999px",
                  background: "var(--gold-deep)",
                  color: "white",
                  fontSize: "var(--text-2xs)",
                  fontWeight: 700,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  border: "1.5px solid white",
                  lineHeight: 1,
                }}
              >
                {formatUnreadBadge(unreadCount)}
              </span>
            )}
          </Link>
        </div>
      </header>

      {/* ── Full-screen overlay ── */}
      {open && (
        <SpatialOverlay aria-label="Menu" onDismiss={() => setOpen(false)} style={{ position: "fixed", inset: 0, zIndex: 100, display: "flex", padding: "0.5rem" }} onClick={event => { if (event.target === event.currentTarget) setOpen(false); }}>
        <div
          className="ddp-light-panel"
          style={{
            width: "100%",
            maxHeight: "100%",
            display: "flex",
            flexDirection: "column",
            overflowY: "auto",
          }}
        >
          {/* Overlay header */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "0 1rem",
              height: "56px",
              borderBottom: "1px solid var(--ink-line)",
              flexShrink: 0,
            }}
          >
            <span
              style={{
                fontWeight: 700,
                fontSize: "17px",
                letterSpacing: "-0.03em",
                color: "var(--ink-text)",
              }}
            >
              Menu
            </span>
            <button
              onClick={() => setOpen(false)}
              aria-label={"Menu sluiten"}
              style={{
                width: "var(--tap-target-min)",
                height: "var(--tap-target-min)",
                borderRadius: "50%",
                background: "var(--surface-2)",
                border: "none",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <X style={{ width: "16px", height: "16px", color: "var(--ink-text)" }} />
            </button>
          </div>

          {/* User card */}
          <div style={{ padding: "16px 16px 8px" }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "12px",
                padding: "14px 16px",
              }}
            >
              <div
                style={{
                  width: "44px",
                  height: "44px",
                  borderRadius: "50%",
                  background: "var(--gold)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "var(--ink)",
                  fontSize: "15px",
                  fontWeight: 700,
                  flexShrink: 0,
                }}
              >
                {user.avatar ? <img src={user.avatar} alt="" className="h-full w-full rounded-full object-cover" /> : initials}
              </div>
              <div>
                <div
                  style={{
                    fontWeight: 600,
                    fontSize: "15px",
                    color: "var(--ink-text)",
                    letterSpacing: "-0.01em",
                  }}
                >
                  {user.name}
                </div>
                <div style={{ fontSize: "13px", color: "var(--ink-muted)", marginTop: "1px" }}>
                  {roleLabel}
                </div>
              </div>
            </div>
          </div>

          {/* Nav items */}
          <nav style={{ flex: 1, padding: "8px 16px", overflowY: "auto" }}>
            <div style={{ overflow: "hidden" }}>
              {groupNavigation(visibleItems, lang === "en").map(([group, items]) => <section key={group} aria-label={group}><h2 className="ddp-nav-group">{group}</h2>{items.map((item) => {
                const active = pathname === item.href || pathname.startsWith(item.href + "/");
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    onClick={() => setOpen(false)}
                    className={`ddp-nav-item${active ? " active" : ""}`}
                    style={{ padding: "12px 14px", marginBottom: "2px" }}
                  >
                    <span style={{ flex: 1, fontSize: "15px" }}>{item.label}</span>
                  </Link>
                );
              })}</section>)}
            </div>
          </nav>

          {/* Bottom actions */}
          <div style={{ padding: "8px 16px 32px", flexShrink: 0, borderTop: "1px solid var(--ink-line)" }}>
            <Link
              href="/"
              onClick={() => setOpen(false)}
              className="ddp-nav-item"
              style={{ justifyContent: "center", padding: "12px 16px", marginTop: "10px" }}
            >
              {t.nav.toWebsite}
            </Link>
            <button
              onClick={() => { toggle(); }}
              className="ddp-nav-item w-full text-left mt-0.5"
              style={{ padding: "12px 14px" }}
            >
              <Globe style={{ width: "16px", height: "16px" }} />
              <span style={{ fontSize: "15px" }}>{t.common.switchLang}</span>
            </button>

            <button
              onClick={handleLogout}
              className="ddp-nav-item w-full text-left mt-0.5"
              style={{ padding: "12px 14px" }}
            >
              <LogOut style={{ width: "16px", height: "16px" }} />
              <span style={{ fontSize: "15px" }}>{n.logout}</span>
            </button>
          </div>
        </div>
        </SpatialOverlay>
      )}

      {/* ── Onderbalk ── */}
      <nav className="ddp-bottom-nav" aria-label="Hoofdnavigatie" style={{ gridTemplateColumns: `repeat(${bottomTabs.length + 1}, minmax(0, 1fr))` }}>
        <span aria-hidden="true" className="ddp-bottom-pill" style={{
          width: `calc((100% - 8px) / ${bottomTabs.length + 1})`,
          transform: `translateX(${Math.max(activeIndex, 0) * 100}%)`,
          opacity: activeIndex < 0 ? 0 : 1,
        }} />
        {bottomTabs.map((tab, index) => {
          const Icon = tab.icon;
          const active = !open && index === selectedTab;
          const showBadge = tab.key === "aanvragen" && unreadCount > 0;
          return (
            <Link
              key={tab.key}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              onClick={() => setOpen(false)}
              style={{
                flex: 1, display: "flex", flexDirection: "column", alignItems: "center",
                justifyContent: "center", gap: "2px", padding: "6px 2px 4px",
                textDecoration: "none", position: "relative",
                color: active ? "var(--gold-deep)" : "var(--muted)",
              }}
            >
              <div style={{ position: "relative" }}>
                <Icon style={{ width: "21px", height: "21px" }} strokeWidth={active ? 2.4 : 2} />
                {showBadge && (
                  <span
                    style={{
                      position: "absolute", top: "-4px", right: "-8px",
                      minWidth: "15px", height: "15px", padding: "0 3px",
                      borderRadius: "999px", background: "var(--gold-deep)", color: "white",
                      fontSize: "var(--text-3xs)", fontWeight: 700, display: "flex",
                      alignItems: "center", justifyContent: "center", lineHeight: 1,
                      border: "1.5px solid white",
                    }}
                  >
                    {formatUnreadBadge(unreadCount)}
                  </span>
                )}
              </div>
              <span style={{ fontSize: "var(--text-2xs)", fontWeight: active ? 700 : 500 }}>{tab.label}</span>
            </Link>
          );
        })}
        <button
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
          aria-expanded={open}
          style={{
            flex: 1, display: "flex", flexDirection: "column", alignItems: "center",
            justifyContent: "center", gap: "2px", padding: "6px 2px 4px",
            background: "none", border: "none", cursor: "pointer",
            color: open ? "var(--gold-deep)" : "var(--muted)",
          }}
        >
          <MoreHorizontal style={{ width: "21px", height: "21px" }} strokeWidth={open ? 2.4 : 2} />
          <span style={{ fontSize: "var(--text-2xs)", fontWeight: open ? 700 : 500 }}>Meer</span>
        </button>
      </nav>
    </div>
  );
}
