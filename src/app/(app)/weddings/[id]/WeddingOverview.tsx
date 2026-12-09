import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { activeVendorBooking, weddingAccessWhere } from "@/lib/wedding-access";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import ShieldAvatar from "@/components/ShieldAvatar";
import { getDownloadUrl } from "@/lib/r2";
import VendorDashboardInline from "@/components/VendorDashboardInline";
import WeddingVendorSlots from "@/components/WeddingVendorSlots";
import VendorNotesEditor from "@/components/VendorNotesEditor";
import TabNav from "./TabNav";
import { getServerLang } from "@/lib/server-lang";
import { formatDateRange } from "@/lib/dateRange";

function daysUntil(date: Date) {
  return Math.ceil((new Date(date).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
}

export default async function WeddingOverview({ id, dashboard = false, preparation }: { id: string; dashboard?: boolean; preparation?: React.ReactNode }) {
  const user = await getSession();
  if (!user) redirect("/login");

  const { lang, t } = await getServerLang();
  const tw = t.wedding;

  const accessWhere = { id, ...weddingAccessWhere(user, "portal") };

  let wedding;
  try {
    wedding = await prisma.wedding.findFirst({
      where: accessWhere,
      include: {
        teamMembers: { include: { user: { select: { id: true, name: true, role: true } } } },
        vendors: {
          include: {
            vendor: {
              select: {
                id: true,
                name: true,
                category: true,
                emblemPhoto: true,
                contactPerson: true,
                email: true,
                phone: true,
                userId: true,
              },
            },
          },
        },

      },
    });
  } catch (err) {
    console.error("[WeddingDetailPage] DB error:", err);
    throw new Error(`Database fout: ${err instanceof Error ? err.message : String(err)}`);
  }

  if (!wedding) notFound();

  // For vendor users: find their own Vendor.id (and category) so we can
  // filter the dashboard list and gate the Dream Team overview.
  let ownVendorId: string | null = null;
  let ownVendorCategory: string | null = null;
  if (user.role === "vendor") {
    const booking = await prisma.weddingVendor.findFirst({ where: { weddingId: id, ...activeVendorBooking(user.id) }, select: { vendor: { select: { id: true, category: true } } } });
    const ownVendor = booking?.vendor;
    ownVendorId = ownVendor?.id ?? null;
    ownVendorCategory = ownVendor?.category ?? null;
  }

  const emblems = new Map(await Promise.all(wedding.vendors.map(async ({ vendor }) =>
    [vendor.id, vendor.emblemPhoto ? await getDownloadUrl(vendor.emblemPhoto).catch(() => null) : null] as const
  )));
  const days = daysUntil(wedding.date);
  const isVendor = user.role === "vendor";
  const ownStatus = isVendor ? wedding.vendors.find((wv) => wv.vendor.id === ownVendorId)?.status ?? null : null;
  // Het volledige Dream Team-overzicht (alle leveranciers op deze bruiloft,
  // altijd inline zichtbaar) is alleen relevant voor wie de bruiloft
  // coördineert: bruidspaar/planner/teamlid, en de weddingplanner-leverancier.
  const showDreamTeam = !isVendor || ownVendorCategory === "weddingplanner";
  // Overige leveranciers krijgen geen inline lijst, maar wel een link om op
  // aanvraag te zien wie er nog meer werkt (en contact te leggen) — zolang
  // hun eigen boeking nog "lead" is. Zodra ze zelf bevestigd zijn is die
  // taak klaar en verdwijnt de link weer.
  const showTeamDiscoveryLink = isVendor && ownVendorCategory !== "weddingplanner" && ownStatus === "lead";
  const urgent = days >= 0 && days <= 14;

  return (
    <div className="ddp-workspace px-4 py-6 md:p-8 max-w-5xl mx-auto">

      {/* Breadcrumb */}
      {!dashboard && <Link href="/dashboard" className="inline-flex items-center gap-1 mb-5 text-sm" style={{ color: "var(--gold-deep)", fontWeight: 600 }}>
        {tw.backToDashboard}
      </Link>}

      {/* Header — dark hero: naam, datum + locatie, aftellen */}
      <div className="dash-hero mb-6" style={{ padding: "1.5rem 1.75rem", display: "flex", alignItems: "center", gap: "1.375rem", flexWrap: "wrap" }}>
        <div style={{ flex: 1, minWidth: "200px" }}>
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
            <h1 data-spatial-detail className="ddp-display" style={{ letterSpacing: "-0.01em", color: "var(--ink-text)" }}>
              {wedding.title}
            </h1>
          </div>
          <div className="text-sm mt-1" style={{ color: "var(--ink-muted)" }}>
            {formatDateRange(new Date(wedding.date), wedding.endDate ? new Date(wedding.endDate) : null, lang === "en" ? "en-GB" : "nl-NL")}{wedding.venue ? ` · ${wedding.venue}` : ""}
          </div>
        </div>

        <div style={{ textAlign: "right", flexShrink: 0 }}>
          <div className="ddp-number" style={{ color: urgent ? "var(--gold-deep)" : "var(--ink-text)" }}>
            {Math.max(0, days)}
          </div>
          <div style={{ fontSize: "var(--text-2xs)", color: "var(--ink-muted)", textTransform: "uppercase", letterSpacing: "0.08em", marginTop: "2px" }}>
            {days > 0 ? tw.days : days === 0 ? tw.today : tw.passed}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <TabNav id={id} overviewHref={dashboard ? "/dashboard" : undefined} isVendor={isVendor} isAdmin={user.role === "admin"} hideTeamTab={isVendor && !showDreamTeam && !showTeamDiscoveryLink} />

      {preparation}

      {/* Content grid */}
      <div className={dashboard ? "grid gap-4" : "grid grid-cols-1 lg:grid-cols-3 gap-8"}>

        {/* Main column */}
        <div className={dashboard ? "min-w-0" : "min-w-0 lg:col-span-2"}>

          {/* Leveranciers: gekoppelde boekingen voor iedereen, invulplekken voor het bruidspaar. */}
            <section className="ddp-card mb-8">
              <div className="flex items-baseline justify-between mb-1">
                <h3 className="dash-section-title">{tw.dreamTeam}</h3>
                {!isVendor && (
                  <Link href={`/weddings/${id}/vendors`} className="text-sm" style={{ color: "var(--gold-deep)", fontWeight: 600 }}>
                    {tw.manage}
                  </Link>
                )}
              </div>
              {wedding.vendors.length === 0 && user.role !== "couple" ? (
                <p className="text-sm text-center py-6" style={{ color: "var(--muted)", borderTop: "1px solid var(--border)" }}>{tw.noVendors}</p>
              ) : (
                <div style={{ borderTop: "1px solid var(--border)" }}>
                  {/* Eén rij per leverancier die doorklikt naar het eigen dashboard —
                      géén gestapelde volledige dashboards meer op deze pagina. */}
                  {wedding.vendors.map((wv) => {
                    const statusLabel = tw.vendorStatusLabels[wv.status as keyof typeof tw.vendorStatusLabels] ?? wv.status;
                    const needsAttention = wv.status === "lead";
                    if (isVendor && wv.vendor.id !== ownVendorId) {
                      return <div key={wv.id} className="dash-row"><ShieldAvatar clipId={wv.id} photoUrl={emblems.get(wv.vendor.id)} /><div className="min-w-0">
                        <p className="break-words text-sm">{wv.vendor.name}</p>
                        <p className="text-xs capitalize text-muted">{wv.vendor.category}</p>
                      </div></div>;
                    }
                    return (
                      <Link key={wv.id} href={`/weddings/${id}/vendors/${wv.id}`} className="dash-row">
                        <ShieldAvatar clipId={wv.id} photoUrl={emblems.get(wv.vendor.id)} />
                        <div className="flex-1 min-w-0">
                          <div className="ddp-display text-sm break-words" style={{ fontWeight: 700, color: "var(--foreground)" }}>{wv.vendor.name}</div>
                          <div className="text-xs capitalize" style={{ color: "var(--muted)" }}>{wv.vendor.category}</div>
                        </div>
                        <span
                          className="text-xs flex-shrink-0"
                          style={{
                            fontWeight: 700,
                            textTransform: "uppercase",
                            letterSpacing: "0.05em",
                            color: needsAttention ? "var(--gold-deep)" : "var(--muted-light)",
                          }}
                        >
                          {statusLabel}
                        </span>
                        <span className="flex-shrink-0" style={{ color: "var(--gold-deep)", fontWeight: 600 }}>→</span>
                      </Link>
                    );
                  })}
                </div>
              )}
              {user.role === "couple" && (
                <WeddingVendorSlots weddingId={id} linked={wedding.vendors.map(({ vendor }) => vendor.category)}
                  initialHidden={wedding.hiddenVendorCategories} />
              )}
            </section>

          {/* Leverancier ziet zijn eigen werkpaneel direct op deze pagina */}
          {isVendor && (() => {
            const own = wedding.vendors.filter((wv) => wv.vendor.id === ownVendorId);
            if (own.length === 0) return null;
            return (
              <div className="space-y-4">
                {own.map((wv) => (
                  <VendorDashboardInline
                    key={wv.id}
                    weddingId={id}
                    wvId={wv.id}
                    vendorName={wv.vendor.name}
                    vendorCategory={wv.vendor.category}
                    userRole={user.role}
                    userId={user.id}
                    vendorUserId={wv.vendor.userId}
                  />
                ))}
              </div>
            );
          })()}
        </div>

        {/* Sidebar */}
        <div>

          {!isVendor && wedding.notes && (
            <section className="mb-8">
              <h3 className="dash-section-title mb-1">{tw.notes}</h3>
              <p className="text-sm leading-relaxed pt-3" style={{ color: "var(--muted)", borderTop: "1px solid var(--border)" }}>{wedding.notes}</p>
            </section>
          )}

          {/* Eigen notities — alleen zichtbaar en bewerkbaar voor de leverancier zelf */}
          {isVendor && (() => {
            const ownWv = wedding.vendors.find((wv) => wv.vendor.id === ownVendorId);
            if (!ownWv) return null;
            return (
              <section>
                <h3 className="dash-section-title mb-1">{tw.myNotes}</h3>
                <VendorNotesEditor weddingId={id} wvId={ownWv.id} initialNotes={ownWv.notes ?? ""} />
              </section>
            );
          })()}
        </div>
      </div>
    </div>
  );
}
