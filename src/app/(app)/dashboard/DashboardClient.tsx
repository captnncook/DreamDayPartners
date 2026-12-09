"use client";

import SpatialOverlay from "@/components/SpatialOverlay";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Plus, Check, X } from "lucide-react";
import ClaimRequests from "@/components/admin/ClaimRequests";
import { formatDateRange } from "@/lib/dateRange";
import { useLang } from "@/components/LangProvider";
import type { T } from "@/lib/i18n";

function formatDate(iso: string) {
  return new Intl.DateTimeFormat("nl-NL", { day: "numeric", month: "long", year: "numeric" }).format(new Date(iso));
}
function formatDateShort(iso: string) {
  return new Intl.DateTimeFormat("nl-NL", { day: "numeric", month: "short" }).format(new Date(iso));
}

type Wedding = { id: string; title: string; venue?: string | null; date: string; endDate?: string | null; status: string; days: number };
type Stats = { total: number; upcoming30: number; thisYear: number };
type VendorRequest = { id: string; weddingTitle: string; weddingVenue?: string | null; weddingDate: string; weddingEndDate?: string | null };
type PaymentDeadline = { wvId: string; weddingId: string; vendorName: string; label: string; due: string; days: number };
type MyReview = { ratingQuality: number; ratingCommunication: number; ratingReliability: number; ratingValue: number; wouldRecommend: boolean; text: string | null };
type PastWeddingVendor = { wvId: string; vendorId: string; name: string; category: string; reviewLinkUrl: string | null; myReview: MyReview | null };

interface Props {
  showWeddingOverview?: boolean;
  user: { id: string; name: string; role: string };
  greeting: string;
  stats: Stats;
  weddings: Wedding[];
  vendorRequests?: VendorRequest[];
  paymentDeadlines?: PaymentDeadline[];
  pastWeddingVendors?: PastWeddingVendor[];
  vendorWeddingLimitInfo?: { atLimit: boolean; count: number; limit: number } | null;
}

export default function DashboardClient({ user, greeting, stats, weddings, vendorRequests = [], paymentDeadlines = [], pastWeddingVendors = [], vendorWeddingLimitInfo = null, showWeddingOverview = false }: Props) {
  const { t, lang } = useLang();
  const router = useRouter();
  const [requests, setRequests] = useState(vendorRequests);
  const [processingRequest, setProcessingRequest] = useState<string | null>(null);
  const [reviewVendors, setReviewVendors] = useState(pastWeddingVendors);
  const [reviewTarget, setReviewTarget] = useState<PastWeddingVendor | null>(null);

  async function respondToRequest(wvId: string, action: "accept" | "decline") {
    setProcessingRequest(wvId);
    const res = await fetch(`/api/vendor/requests/${wvId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    if (res.ok) {
      setRequests((prev) => prev.filter((r) => r.id !== wvId));
      // Ververs zodat een geaccepteerde bruiloft in de lijst verschijnt.
      if (action === "accept") router.refresh();
    }
    setProcessingRequest(null);
  }

  // De eerstvolgende bruiloft krijgt een eigen, prominente plek (niet voor bruidspaar — die heeft al een eigen countdown-blok).
  const sortedWeddings = [...weddings].sort((a, b) => {
    const aUp = a.days >= 0, bUp = b.days >= 0;
    if (aUp && !bUp) return -1;
    if (!aUp && bUp) return 1;
    return a.days - b.days;
  });
  const heroWedding = (user.role === "planner" || user.role === "team_member")
    ? sortedWeddings.find((w) => w.days >= 0) ?? null
    : null;
  const restWeddings = heroWedding ? sortedWeddings.filter((w) => w.id !== heroWedding.id) : sortedWeddings;

  return (
    <div className="ddp-workspace px-4 py-6 md:p-8 max-w-3xl mx-auto">
      {/* Header */}
      {!showWeddingOverview && <div className="mb-8" style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", flexWrap: "wrap", gap: "var(--space-5)" }}>
        <div>
          <h1 className="ddp-display" style={{ letterSpacing: "-0.01em", color: "var(--foreground)" }}>
            {greeting}
          </h1>
          <p className="text-sm mt-1" style={{ color: "var(--muted)" }}>
            {new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "nl-NL", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date())}
          </p>
        </div>
        {user.role === "planner" && (
          <div style={{ display: "flex", gap: "var(--space-8)" }}>
            <StatInline value={stats.total} label={t.dashboardPage.statWeddings} />
            <StatInline value={stats.upcoming30} label={t.dashboardPage.statUpcoming30} />
          </div>
        )}
        {user.role === "vendor" && !vendorWeddingLimitInfo?.atLimit && (
          <Link href="/mijn-bruiloften" className="ddp-btn-secondary" style={{ textDecoration: "none", whiteSpace: "nowrap" }}>
            <Plus className="w-3.5 h-3.5" /> {t.dashboardPage.addWedding}
          </Link>
        )}
      </div>}

      {/* Admin: accountverzoeken & platformactiviteit */}
      {user.role === "admin" && <AdminOverview t={t} />}

      {/* Gratis-limiet bereikt (leverancier) — blijft zichtbaar tot upgrade */}
      {user.role === "vendor" && vendorWeddingLimitInfo?.atLimit && (
        <section className="mb-8" style={{ background: "var(--sand)", borderLeft: "3px solid var(--gold)", borderRadius: "0 var(--radius-md) var(--radius-md) 0", padding: "1.25rem 1.5rem" }}>
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div>
              <div className="ddp-display" style={{ fontSize: "var(--text-xl)", fontWeight: 700, color: "var(--foreground)" }}>
                {t.dashboardPage.vendorLimitTitle.replace("{n}", String(vendorWeddingLimitInfo.limit))}
              </div>
              <p style={{ fontSize: "var(--text-base)", color: "var(--muted)", marginTop: "2px" }}>
                {t.dashboardPage.vendorLimitSub}
              </p>
            </div>
            <Link href="/leveranciers/mijn-profiel" className="ddp-btn-gold" style={{ background: "var(--gold)", color: "var(--ink)", fontWeight: 700, fontSize: "var(--text-base)", padding: "0.6rem 1.25rem", borderRadius: "var(--radius-full)", textDecoration: "none", whiteSpace: "nowrap" }}>
              {t.dashboardPage.upgradeToPremium}
            </Link>
          </div>
        </section>
      )}

      {/* Dream Team-uitnodigingen (leverancier) */}
      {user.role === "vendor" && requests.length > 0 && (
        <section className="mb-8">
          <h2 className="dash-section-title mb-3">{t.dashboardPage.newInvitationsTitle}</h2>
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-5)" }}>
            {requests.map((r) => {
              const busy = processingRequest === r.id;
              return (
                <div key={r.id} style={{ borderLeft: "3px solid var(--gold)", background: "var(--sand)", borderRadius: "0 var(--radius-md) var(--radius-md) 0", padding: "1rem 1.25rem" }}>
                  <div className="ddp-display" style={{ fontSize: "var(--text-2xl)", fontWeight: 700, color: "var(--foreground)" }}>{r.weddingTitle}</div>
                  <div style={{ fontSize: "var(--text-sm)", color: "var(--muted)", marginTop: "2px" }}>
                    {r.weddingVenue ? `${r.weddingVenue} · ` : ""}{formatDateRange(new Date(r.weddingDate), r.weddingEndDate ? new Date(r.weddingEndDate) : null)}
                  </div>
                  <p style={{ fontSize: "var(--text-base)", color: "var(--muted)", margin: "0.625rem 0" }}>
                    {t.dashboardPage.invitedToDreamTeam}
                  </p>
                  <div className="flex gap-2">
                    <button
                      onClick={() => respondToRequest(r.id, "accept")}
                      disabled={busy}
                      className="ddp-btn-primary"
                      style={{ fontSize: "var(--text-base)", padding: "0.4rem 1rem" }}
                    >
                      <Check className="w-3.5 h-3.5" /> {busy ? t.dashboardPage.busy : t.vendors.accept}
                    </button>
                    <button
                      onClick={() => respondToRequest(r.id, "decline")}
                      disabled={busy}
                      className="ddp-btn-ghost"
                      style={{ fontSize: "var(--text-base)", padding: "0.4rem 0.875rem" }}
                    >
                      <X className="w-3.5 h-3.5" /> {t.vendors.decline}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Vandaag: trouwdag (leverancier) */}
      {user.role === "vendor" && weddings.filter((w) => w.days === 0).map((w) => (
        <section key={w.id} className="mb-8">
          <div style={{ background: "var(--surface)", border: "1px solid var(--border)", color: "var(--foreground)", borderRadius: "var(--radius-lg)", padding: "1.25rem 1.5rem", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "var(--space-6)", flexWrap: "wrap" }}>
            <div>
              <div style={{ fontSize: "var(--text-xs)", fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--gold-deep)" }}>{t.dashboardPage.today}</div>
              <div className="ddp-display" style={{ fontSize: "var(--text-3xl)", fontWeight: 700, marginTop: "2px" }}>{w.title}</div>
              {w.venue && <div style={{ fontSize: "var(--text-base)", color: "var(--ink-muted)", marginTop: "2px" }}>{w.venue}</div>}
            </div>
            <Link
              href={`/weddings/${w.id}`}
              className="ddp-btn-gold"
              style={{ background: "var(--gold)", color: "var(--ink)", fontWeight: 700, fontSize: "var(--text-base)", padding: "0.6rem 1.25rem", borderRadius: "var(--radius-full)", textDecoration: "none", whiteSpace: "nowrap" }}
            >
              {t.dashboardPage.openRunSheet}
            </Link>
          </div>
        </section>
      ))}

      {/* Naderende betaaldeadlines — feitelijk, uit echte boekingen */}
      {!showWeddingOverview && paymentDeadlines.length > 0 && (
        <section className="mb-8">
          <h2 className="dash-section-title mb-1">{t.dashboardPage.paymentDeadlinesTitle}</h2>
          <div style={{ borderTop: "1px solid var(--border)" }}>
            {paymentDeadlines.map((d) => {
              const urgent = d.days <= 3;
              const timing =
                d.days < 0 ? (Math.abs(d.days) === 1 ? t.dashboardPage.overdueOneDay : t.dashboardPage.overdueDays.replace("{n}", String(Math.abs(d.days))))
                : d.days === 0 ? t.dashboardPage.dueToday
                : (d.days === 1 ? t.dashboardPage.dueInOneDay : t.dashboardPage.dueInDays.replace("{n}", String(d.days)));
              return (
                <Link key={`${d.wvId}-${d.label}`} href={`/weddings/${d.weddingId}/vendors/${d.wvId}`} className="dash-row">
                  <div className="flex-1 min-w-0">
                    <div className="text-sm" style={{ fontWeight: 600 }}>
                      {d.label} <span className="ddp-display" style={{ fontWeight: 700 }}>{d.vendorName}</span>
                    </div>
                    <div className="text-xs mt-0.5" style={{ color: "var(--muted)" }}>{formatDate(d.due)}</div>
                  </div>
                  <span className="text-sm flex-shrink-0" style={{ fontWeight: 700, color: urgent ? "var(--gold-deep)" : "var(--muted)" }}>
                    {timing}
                  </span>
                  <span className="flex-shrink-0" style={{ color: "var(--gold-deep)", fontWeight: 600 }}>→</span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Signature-element: eerstvolgende bruiloft */}
      {heroWedding && <NextWeddingHero wedding={heroWedding} t={t} />}

      {/* Leverancier: agenda */}
      {user.role === "vendor" && weddings.length > 0 && (
        <section className="mb-8">
          <h2 className="dash-section-title mb-2">{t.dashboardPage.agendaTitle}</h2>
          <div>
            {[...weddings]
              .filter((w) => w.days >= -7)
              .sort((a, b) => a.days - b.days)
              .slice(0, 8)
              .map((w) => <WeddingRow key={w.id} wedding={w} t={t} />)}
          </div>
        </section>
      )}

      {/* Bruiloften — leverancier heeft de agenda hierboven al, admin beheert dit via de sidebar,
          bruidspaar heeft altijd maar één bruiloft (die staat al in de countdown hieronder) */}
      {user.role !== "vendor" && user.role !== "admin" && user.role !== "couple" && (
        <section className="mb-8">
          <div className="flex items-center justify-between mb-2">
            <h2 className="dash-section-title">{t.dashboardPage.weddingsTitle}</h2>
            {user.role === "planner" && (
              <Link href="/weddings/new" className="ddp-btn-primary" style={{ fontSize: "var(--text-base)", padding: "0.4rem 1rem" }}>
                <Plus className="w-3.5 h-3.5" /> {t.dashboardPage.newBtn}
              </Link>
            )}
          </div>

          {weddings.length === 0 ? (
            <div style={{ padding: "2.5rem 0", textAlign: "center" }}>
              <p className="text-sm font-medium" style={{ color: "var(--muted)" }}>{t.dashboardPage.noWeddingsYet}</p>
              {user.role === "planner" && (
                <Link href="/weddings/new" className="ddp-btn-primary inline-flex mt-4 text-sm">{t.dashboardPage.createFirstWedding}</Link>
              )}
            </div>
          ) : restWeddings.length === 0 ? (
            heroWedding ? null : <p className="text-sm" style={{ color: "var(--muted)", padding: "1rem 0" }}>{t.dashboardPage.noOtherWeddingsPlanned}</p>
          ) : (
            <div>{restWeddings.map((w) => <WeddingRow key={w.id} wedding={w} t={t} />)}</div>
          )}
        </section>
      )}

      {/* Countdown (bruidspaar) */}
      {user.role === "couple" && weddings[0] && !showWeddingOverview && (
        <section className="mb-6">
          <div className="ddp-card text-center" style={{ background: "var(--sand)", borderColor: "var(--gold-light)" }}>
            <p className="ddp-display text-sm mb-1" style={{ color: "var(--muted)" }}>{t.dashboardPage.countdownLabel}</p>
            <div className="ddp-number" style={{ color: "var(--gold-deep)", marginBottom: "var(--space-1)" }}>
              {Math.max(0, weddings[0].days)}
            </div>
            <div className="ddp-display" style={{ fontSize: "0.9rem", color: "var(--muted)" }}>{t.dashboardPage.daysUntilDreamDay}</div>
            <div className="mt-4 pt-4" style={{ borderTop: "1px solid var(--gold-light)" }}>
              <div className="flex justify-between text-sm mb-2">
                <span style={{ color: "var(--muted)" }}>{t.dashboardPage.dateLabel}</span>
                <span className="font-medium">{formatDateRange(new Date(weddings[0].date), weddings[0].endDate ? new Date(weddings[0].endDate) : null)}</span>
              </div>
              {weddings[0].venue && (
                <div className="flex justify-between text-sm">
                  <span style={{ color: "var(--muted)" }}>{t.dashboardPage.locationLabel}</span>
                  <span className="font-medium text-right" style={{ maxWidth: "60%" }}>{weddings[0].venue}</span>
                </div>
              )}
            </div>
            <Link
              href={`/weddings/${weddings[0].id}`}
              className="ddp-btn-gold mt-4"
              style={{ display: "inline-flex", background: "var(--gold)", color: "var(--ink)", fontWeight: 700, fontSize: "var(--text-base)", padding: "0.65rem 1.375rem", borderRadius: "var(--radius-full)", textDecoration: "none" }}
            >
              {t.dashboardPage.toOurWedding}
            </Link>
          </div>
        </section>
      )}

      {/* Reviews (bruidspaar) — verschijnt zodra de bruiloft achter de rug is */}
      {user.role === "couple" && weddings[0] && weddings[0].days < 0 && reviewVendors.length > 0 && (
        <section className="mb-8">
          <p style={{ fontSize: "var(--text-md)", color: "var(--muted)", lineHeight: 1.6, marginBottom: "var(--space-7)" }}>
            {t.dashboardPage.reviewsIntro}
          </p>
          <div style={{ borderTop: "1px solid var(--border)" }}>
            {reviewVendors.map((v) => (
              <div key={v.wvId} className="dash-row">
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="ddp-display" style={{ fontSize: "var(--text-lg)", fontWeight: 700, color: "var(--foreground)" }}>{v.name}</div>
                  <div style={{ fontSize: "var(--text-sm)", color: "var(--muted)", textTransform: "capitalize" }}>{v.category}</div>
                </div>
                <div className="flex items-center gap-3 flex-shrink-0">
                  {v.reviewLinkUrl && (
                    <a href={v.reviewLinkUrl} target="_blank" rel="noopener noreferrer" style={{ fontSize: "var(--text-base)", color: "var(--muted)", textDecoration: "underline" }}>
                      {t.dashboardPage.reviewElsewhere}
                    </a>
                  )}
                  <button onClick={() => setReviewTarget(v)} className="ddp-btn-secondary" style={{ fontSize: "var(--text-base)", padding: "0.4rem 1rem" }}>
                    {v.myReview ? t.dashboardPage.editReview : t.dashboardPage.writeReview}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {reviewTarget && weddings[0] && (
        <ReviewModal
          target={reviewTarget}
          weddingId={weddings[0].id}
          t={t}
          onClose={() => setReviewTarget(null)}
          onSaved={(myReview) => {
            setReviewVendors((prev) => prev.map((v) => (v.vendorId === reviewTarget.vendorId ? { ...v, myReview } : v)));
            setReviewTarget(null);
          }}
        />
      )}
    </div>
  );
}

const EVENT_META: Record<string, { color: string }> = {
  password_reset:     { color: "var(--muted)" },
  email_change:       { color: "var(--foreground)" },
  vendor_type_change: { color: "var(--foreground)" },
  claim_approved:     { color: "var(--gold-deep)" },
  claim_rejected:     { color: "var(--muted-light)" },
  claim_reminder:     { color: "var(--gold-deep)" },
  account_created:    { color: "var(--gold-deep)" },
  payment_failed:     { color: "var(--gold-deep)" },
  payment_recovered:  { color: "var(--muted)" },
  impersonate_start:  { color: "var(--gold-deep)" },
  impersonate_stop:   { color: "var(--muted)" },
  error:               { color: "var(--gold-deep)" },
};

type AdminEvent = { id: string; type: string; label: string; message: string; targetEmail?: string | null; createdAt: string };
type TopVendor = { id: string; name: string; category: string; viewCount: number };

function AdminOverview({ t }: { t: T }) {
  const [events, setEvents] = useState<AdminEvent[]>([]);
  const [topVendors, setTopVendors] = useState<TopVendor[]>([]);
  const [loginsToday, setLoginsToday] = useState(0);
  const [loginsWeek, setLoginsWeek] = useState(0);
  const [openErrorCount, setOpenErrorCount] = useState(0);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    fetch("/api/admin/overview").then(r => r.ok ? r.json() : null).then(d => {
      if (d) {
        setEvents(d.recentEvents ?? []);
        setTopVendors(d.topVendors ?? []);
        setLoginsToday(d.loginsToday ?? 0);
        setLoginsWeek(d.loginsWeek ?? 0);
        setOpenErrorCount(d.openErrorCount ?? 0);
      }
      setLoaded(true);
    });
  }, []);

  if (!loaded) return null;

  return (
    <>
      {/* Platformactiviteit — inline cijfers, geen kaartgrid */}
      <div className="flex flex-wrap gap-x-8 gap-y-3 mb-8 pb-5" style={{ borderBottom: "1px solid var(--border)" }}>
        <StatInline value={loginsToday} label={t.dashboardPage.loginsToday} />
        <StatInline value={loginsWeek} label={t.dashboardPage.loginsWeek} />
        <Link href="/admin/errors" style={{ textDecoration: "none" }}>
          <span className="ddp-display" style={{ fontSize: "var(--text-4xl)", fontWeight: 700, letterSpacing: "-0.01em", color: openErrorCount > 0 ? "var(--gold-deep)" : "var(--foreground)" }}>{openErrorCount}</span>
          <span style={{ display: "block", fontSize: "var(--text-2xs)", color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.07em", marginTop: "1px" }}>{t.dashboardPage.errorsThisWeek}</span>
        </Link>
      </div>

      <ClaimRequests />

      {topVendors.length > 0 && (
        <section className="mb-8">
          <h2 className="dash-section-title mb-1">{t.dashboardPage.topVendorsTitle}</h2>
          <div style={{ borderTop: "1px solid var(--border)" }}>
            {topVendors.map((v) => (
              <Link key={v.id} href={`/leveranciers/${v.id}`} className="dash-row">
                <div className="flex-1 min-w-0">
                  <div className="ddp-display text-sm truncate" style={{ fontWeight: 700, color: "var(--foreground)" }}>{v.name}</div>
                  <div className="text-xs capitalize" style={{ color: "var(--muted)" }}>{v.category}</div>
                </div>
                <div className="text-sm flex-shrink-0" style={{ fontWeight: 700, color: "var(--gold-deep)" }}>{v.viewCount}</div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {events.length > 0 && (
        <section>
          <h2 className="dash-section-title mb-1">{t.dashboardPage.recentActivityTitle}</h2>
          <div style={{ borderTop: "1px solid var(--border)" }}>
            {events.map((e) => (
              <div key={e.id} className="dash-row">
                <div className="flex-1 min-w-0">
                  <span style={{ fontSize: "var(--text-xs)", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", color: EVENT_META[e.type]?.color ?? "var(--muted)" }}>
                    {e.label}
                  </span>
                  <div className="text-sm mt-0.5" style={{ color: "var(--foreground)" }}>{e.message}</div>
                </div>
                <span className="text-xs flex-shrink-0" style={{ color: "var(--muted-light)" }}>{formatDateShort(e.createdAt)}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

function StatInline({ value, label }: { value: number; label: string }) {
  return (
    <div style={{ textAlign: "right" }}>
      <span className="ddp-number">{value}</span>
      <span style={{ display: "block", fontSize: "var(--text-2xs)", color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.07em", marginTop: "1px" }}>{label}</span>
    </div>
  );
}

function NextWeddingHero({ wedding, t }: { wedding: Wedding; t: T }) {
  const urgent = wedding.days <= 14;

  return (
    <section className="mb-8">
      <div className="ddp-section-label mb-2">{t.dashboardPage.nextWeddingLabel}</div>
      <div className="dash-hero" style={{ padding: "1.75rem", display: "flex", alignItems: "center", gap: "var(--space-8)", flexWrap: "wrap" }}>
        <div style={{ flex: 1, minWidth: "180px" }}>
          <div className="ddp-display" style={{ fontSize: "var(--type-card)", letterSpacing: "-0.01em", color: "var(--ink-text)" }}>
            {wedding.title}
          </div>
          <div style={{ fontSize: "var(--text-base)", color: "var(--ink-muted)", marginTop: "0.3rem" }}>
            {wedding.venue ? `${wedding.venue} · ` : ""}{formatDateRange(new Date(wedding.date), wedding.endDate ? new Date(wedding.endDate) : null)}
          </div>
        </div>

        <div style={{ textAlign: "right" }}>
          <div className="ddp-number" style={{ color: urgent ? "var(--gold-deep)" : "var(--ink-text)" }}>
            {wedding.days}
          </div>
          <div style={{ fontSize: "var(--text-2xs)", color: "var(--ink-muted)", textTransform: "uppercase", letterSpacing: "0.08em", marginTop: "2px" }}>
            {wedding.days === 0 ? t.dashboardPage.today.toLowerCase() : wedding.days === 1 ? t.dashboardPage.dayToGo : t.dashboardPage.daysToGo}
          </div>
        </div>

        <Link
          href={`/weddings/${wedding.id}`}
          className="ddp-btn-gold"
          style={{ background: "var(--gold)", color: "var(--ink)", fontWeight: 700, fontSize: "var(--text-base)", padding: "0.65rem 1.375rem", borderRadius: "var(--radius-full)", textDecoration: "none", whiteSpace: "nowrap" }}
        >
          {t.dashboardPage.openRunSheet}
        </Link>
      </div>
    </section>
  );
}

function WeddingRow({ wedding, t }: { wedding: Wedding; t: T }) {
  const d = new Date(wedding.date);
  const day = d.getDate();
  const month = new Intl.DateTimeFormat("nl-NL", { month: "short" }).format(d);
  const isPast = wedding.days < 0;
  const urgent = wedding.days >= 0 && wedding.days <= 14;

  return (
    <Link href={`/weddings/${wedding.id}`} className="dash-row" style={{ opacity: isPast ? 0.55 : 1 }}>
      <div style={{ textAlign: "center", minWidth: "42px", flexShrink: 0 }}>
        <div style={{ fontSize: "var(--text-2xl)", fontWeight: 700, letterSpacing: "-0.02em", color: "var(--foreground)", lineHeight: 1.1 }}>{day}</div>
        <div style={{ fontSize: "var(--text-2xs)", color: "var(--muted)", textTransform: "uppercase" }}>{month}</div>
      </div>

      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="ddp-display" style={{ fontSize: "var(--text-xl)", fontWeight: 700, color: "var(--foreground)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
          {wedding.title}
        </div>
        {wedding.venue && (
          <div style={{ fontSize: "var(--text-sm)", color: "var(--muted)", marginTop: "1px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {wedding.venue}
          </div>
        )}
      </div>

      <div style={{ textAlign: "right", flexShrink: 0 }}>
        <div style={{ fontSize: "var(--text-lg)", fontWeight: urgent ? 700 : 600, color: urgent ? "var(--gold-deep)" : "var(--foreground)" }}>
          {isPast ? `${Math.abs(wedding.days)}${t.dashboardPage.agoSuffix}` : wedding.days === 0 ? t.dashboardPage.today : `${wedding.days}d`}
        </div>
      </div>
    </Link>
  );
}

function reviewCategories(t: T): { key: keyof Pick<MyReview, "ratingQuality" | "ratingCommunication" | "ratingReliability" | "ratingValue">; label: string }[] {
  return [
    { key: "ratingQuality", label: t.dashboardPage.ratingQuality },
    { key: "ratingCommunication", label: t.dashboardPage.ratingCommunication },
    { key: "ratingReliability", label: t.dashboardPage.ratingReliability },
    { key: "ratingValue", label: t.dashboardPage.ratingValue },
  ];
}

function StarPicker({ value, onChange, t }: { value: number; onChange: (v: number) => void; t: T }) {
  return (
    <div style={{ display: "flex", gap: "2px" }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          onClick={() => onChange(n)}
          style={{ background: "none", border: "none", cursor: "pointer", padding: 0, fontSize: "var(--text-3xl)", lineHeight: 1, color: "var(--gold-deep)" }}
          aria-label={t.dashboardPage.starsAriaLabel.replace("{n}", String(n))}
        >
          {n <= value ? "★" : "☆"}
        </button>
      ))}
    </div>
  );
}

function ReviewModal({
  target, weddingId, onClose, onSaved, t,
}: {
  target: PastWeddingVendor;
  weddingId: string;
  onClose: () => void;
  onSaved: (review: MyReview) => void;
  t: T;
}) {
  const [ratings, setRatings] = useState({
    ratingQuality: target.myReview?.ratingQuality ?? 5,
    ratingCommunication: target.myReview?.ratingCommunication ?? 5,
    ratingReliability: target.myReview?.ratingReliability ?? 5,
    ratingValue: target.myReview?.ratingValue ?? 5,
  });
  const [wouldRecommend, setWouldRecommend] = useState(target.myReview?.wouldRecommend ?? true);
  const [text, setText] = useState(target.myReview?.text ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleSave() {
    setSaving(true);
    setError("");
    const res = await fetch(`/api/catalogus/${target.vendorId}/reviews`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ weddingId, ...ratings, wouldRecommend, text: text.trim() || null }),
    });
    if (res.ok) {
      onSaved({ ...ratings, wouldRecommend, text: text.trim() || null });
    } else {
      const d = await res.json().catch(() => ({}));
      setError(d.error ?? t.dashboardPage.saveFailed);
    }
    setSaving(false);
  }

  return (
    <SpatialOverlay onDismiss={onClose}
      style={{ position: "fixed", inset: 0, zIndex: 200, display: "flex", alignItems: "center", justifyContent: "center", padding: "1rem" }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ padding: "1.75rem", maxWidth: "420px", width: "100%", }}
      >
        <h2 className="ddp-display" style={{ fontSize: "1.125rem", marginBottom: "var(--space-1)" }}>{t.dashboardPage.reviewModalTitle.replace("{name}", target.name)}</h2>
        <p style={{ fontSize: "var(--text-base)", color: "var(--muted)", marginBottom: "var(--space-7)" }}>{t.dashboardPage.reviewModalSub}</p>

        <div className="flex flex-col gap-3 mb-4">
          {reviewCategories(t).map(({ key, label }) => (
            <div key={key} className="flex items-center justify-between">
              <span style={{ fontSize: "var(--text-md)", color: "var(--foreground)" }}>{label}</span>
              <StarPicker value={ratings[key]} onChange={(v) => setRatings((r) => ({ ...r, [key]: v }))} t={t} />
            </div>
          ))}
        </div>

        <label className="flex items-center gap-2 mb-4" style={{ cursor: "pointer" }}>
          <input type="checkbox" checked={wouldRecommend} onChange={(e) => setWouldRecommend(e.target.checked)} />
          <span style={{ fontSize: "var(--text-md)", color: "var(--foreground)" }}>{t.dashboardPage.recommendLabel}</span>
        </label>

        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={4}
          placeholder={t.dashboardPage.reviewTextPlaceholder}
          className="ddp-input resize-none mb-4"
        />

        {error && <p style={{ fontSize: "var(--text-base)", color: "var(--danger)", marginBottom: "var(--space-5)" }}>{error}</p>}

        <div className="flex gap-2">
          <button onClick={handleSave} disabled={saving} className="ddp-btn-primary">
            {saving ? t.dashboardPage.savingEllipsis : t.dashboardPage.postReview}
          </button>
          <button onClick={onClose} className="ddp-btn-secondary">{t.common.cancel}</button>
        </div>
      </div>
    </SpatialOverlay>
  );
}
