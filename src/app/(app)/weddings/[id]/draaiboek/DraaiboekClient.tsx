"use client";

import { useUndoRemoval } from "@/components/UndoRemoval";

import { useDreamDayDialog } from "@/components/DreamDayDialogs";
import SpatialOverlay from "@/components/SpatialOverlay";
import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { CalendarPlus, Printer } from "lucide-react";
import type { TimelineBlockTemplate } from "@/lib/vendorTypeConfigs";
import DraaiboekGrid, { type GridItem, type WeddingVendorRef } from "./DraaiboekGrid";
import { timelineDays, timelineDayIndex } from "@/lib/wedding-timeline-days";
import DatePicker from "@/components/DatePicker";
import { useLang } from "@/components/LangProvider";

type DraaiboekItem = GridItem;

type Draaiboek = {
  id: string;
  title: string;
  date?: string | null; // de dag waarvoor dit draaiboek geldt (meerdaags)
  version: string;
  status: string;
  items: DraaiboekItem[];
};

type TeamMember = { id: string; role: string; user: { id: string; name: string } };
type WeddingVendor = WeddingVendorRef;

interface Props {
  weddingId: string;
  weddingTitle: string;
  weddingDate: string;
  weddingEndDate?: string | null;
  draaiboeken: Draaiboek[];
  teamMembers: TeamMember[];
  vendors: WeddingVendor[];
  initialItemId?: string;
  currentUser: { id: string; role: string; name: string };
  ownBookingIds: string[];
  canCoordinate: boolean;
  vendorTemplate: TimelineBlockTemplate[];
}

// Standaard trouwdag-tijdlijn die het bruidspaar met één klik kan invoegen
// als startpunt — tijden zijn daarna gewoon aan te passen. "Einde feest"
// staat op 23:59 i.p.v. 00:00: het draaiboek is per dag opgebouwd en een
// item om 00:00 zou als eerste (in plaats van laatste) in de tijdlijn komen.
const DRAAIBOEK_TEMPLATE: { startTime: string; title: string }[] = [
  { startTime: "09:00", title: "Aankleding / make-up bruid en bruidegom" },
  { startTime: "12:00", title: "First look" },
  { startTime: "12:30", title: "Bruidspaar shoot" },
  { startTime: "14:30", title: "Ceremonie" },
  { startTime: "15:15", title: "Felicitaties / taart / bubbels" },
  { startTime: "16:00", title: "Groepsfoto's" },
  { startTime: "17:00", title: "Diner" },
  { startTime: "19:00", title: "Speeches" },
  { startTime: "20:00", title: "Avondfeest start" },
  { startTime: "20:30", title: "Openingsdans" },
  { startTime: "23:59", title: "Einde feest" },
];

function toMinutes(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

const INPUT_STYLE: React.CSSProperties = {
  width: "100%", padding: "0.625rem 0.875rem",
  border: "1px solid var(--border)", borderRadius: "10px",
  fontSize: "var(--text-md)", outline: "none", background: "white",
};

export default function DraaiboekClient({
  weddingId, weddingTitle, weddingDate, weddingEndDate, draaiboeken: initial, vendors, currentUser, ownBookingIds, canCoordinate, vendorTemplate, initialItemId,
}: Props) {
  const dreamDayDialog = useDreamDayDialog();
  const { t, lang } = useLang();
  const td = t.draaiboek;
  // Toon één tijdlijn per dag. Oude versies blijven intact en zijn samen zichtbaar.
  const days = useMemo(() => timelineDays(weddingDate, weddingEndDate), [weddingDate, weddingEndDate]);
  const isMultiDay = days.length > 1;
  const [draaiboeken, setDraaiboeken] = useState<Draaiboek[]>(initial);
  const [requestedDay, setActiveDayIndex] = useState(() => {
    const schedule = initial.find(d => d.items.some(item => item.id === initialItemId));
    return timelineDayIndex(days, schedule?.date);
  });
  const activeDayIndex = Math.min(requestedDay, days.length - 1);
  const visibleSchedules = useMemo(() => draaiboeken.filter(d => timelineDayIndex(days, d.date) === activeDayIndex), [draaiboeken, days, activeDayIndex]);
  const removal = useUndoRemoval("DraaiboekClient", async ({ timelineId, itemId }: { timelineId: string; itemId: string }) => {
    const response = await fetch(`/api/weddings/${weddingId}/draaiboek/${timelineId}/items/${itemId}`, { method: "DELETE" });
    if (!response.ok) throw new Error();
    setDraaiboeken(current => current.map(schedule => schedule.id === timelineId
      ? { ...schedule, items: schedule.items.filter(row => row.id !== itemId) }
      : schedule));
  });
  const visibleItems = useMemo(() => visibleSchedules.flatMap(schedule => schedule.items).filter(item => !removal.hidden.has(item.id)), [visibleSchedules, removal.hidden]);
  const activeDraaiboekId = visibleSchedules[0]?.id;

  const [exporting, setExporting] = useState(false);
  const router = useRouter();
  const [showDateEditor, setShowDateEditor] = useState(false);
  const [endDateDraft, setEndDateDraft] = useState(weddingEndDate ? weddingEndDate.split("T")[0] : "");
  const [savingEndDate, setSavingEndDate] = useState(false);
  const [showCalendarLink, setShowCalendarLink] = useState(false);
  const [calendarLink, setCalendarLink] = useState<{ httpsUrl: string; webcalUrl: string } | null>(null);
  const [loadingCalendarLink, setLoadingCalendarLink] = useState(false);
  const [calendarLinkCopied, setCalendarLinkCopied] = useState(false);

  async function openCalendarLink() {
    setShowCalendarLink(true);
    if (calendarLink) return;
    setLoadingCalendarLink(true);
    try {
      const res = await fetch(`/api/me/calendar-link?weddingId=${weddingId}`);
      if (res.ok) setCalendarLink(await res.json());
    } finally {
      setLoadingCalendarLink(false);
    }
  }

  // Einddatum instellen/aanpassen (meerdaagse bruiloft) — kan ook later nog.
  async function saveEndDate(clear = false) {
    setSavingEndDate(true);
    try {
      const res = await fetch(`/api/weddings/${weddingId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endDate: clear ? null : endDateDraft || null }),
      });
      if (res.ok) {
        setShowDateEditor(false);
        router.refresh();
      }
    } finally {
      setSavingEndDate(false);
    }
  }
  const isPlanner = ["admin", "planner", "team_member", "couple"].includes(currentUser.role);
  const isVendor = currentUser.role === "vendor";
  const draggingRef = useRef(false);

  const refresh = useCallback(async () => {
    if (draggingRef.current) return;
    const res = await fetch(`/api/weddings/${weddingId}/draaiboek`);
    if (!res.ok) return;
    const data = await res.json();
    if (!data.draaiboeken) return;
    setDraaiboeken(data.draaiboeken);
  }, [weddingId]);

  useEffect(() => {
    const interval = setInterval(refresh, 12000);
    function onFocus() { refresh(); }
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [refresh]);

  async function exportPdf() {
    if (!activeDraaiboekId) return;
    setExporting(true);
    try {
      const res = await fetch(`/api/weddings/${weddingId}/draaiboek/${activeDraaiboekId}/export?day=${activeDayIndex}`);
      if (!res.ok) return;
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `draaiboek-${weddingTitle.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  }

  function canEditItem(item: DraaiboekItem): boolean {
    if (isPlanner || canCoordinate) return true;
    if (isVendor) return Boolean(item.vendorBookingId && ownBookingIds.includes(item.vendorBookingId));
    return false;
  }

  async function ensureTimeline() {
    if (activeDraaiboekId) return activeDraaiboekId;
    const response = await fetch(`/api/weddings/${weddingId}/draaiboek`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ dayIndex: activeDayIndex }),
    });
    if (!response.ok) return null;
    const { draaiboek } = await response.json() as { draaiboek: Omit<Draaiboek, "items"> };
    setDraaiboeken(current => current.some(d => d.id === draaiboek.id) ? current : [...current, { ...draaiboek, items: [] }]);
    return draaiboek.id;
  }

  async function addItem(patch: Record<string, unknown>, sortOrder = visibleItems.length + 1) {
    const timelineId = await ensureTimeline();
    if (!timelineId) return false;
    return postItem(timelineId, patch, sortOrder);
  }

  async function postItem(timelineId: string, patch: Record<string, unknown>, sortOrder: number) {
    const res = await fetch(`/api/weddings/${weddingId}/draaiboek/${timelineId}/items`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...patch, sortOrder }),
    });
    if (!res.ok) return false;
    const { item } = await res.json();
    setDraaiboeken(current => current.map(schedule => schedule.id === timelineId
      ? { ...schedule, items: [...schedule.items.filter(row => row.id !== item.id), item] }
      : schedule));
    return true;
  }

  const [insertingTemplate, setInsertingTemplate] = useState(false);

  async function insertTemplate() {
    if (!await dreamDayDialog(td.confirmInsertTemplate)) return;
    setInsertingTemplate(true);
    try {
      const timelineId = await ensureTimeline();
      if (!timelineId) throw new Error();
      const template = isVendor
        ? vendorTemplate.map(({ label: title, defaultDuration }, index, entries) => {
            const offset = entries.slice(0, index).reduce((total, entry) => total + (entry.defaultDuration ?? 60), 0);
            const minutes = 9 * 60 + offset;
            const startTime = `${String(Math.floor(minutes / 60) % 24).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
            return { startTime, title, duration: defaultDuration ?? 60 };
          })
        : DRAAIBOEK_TEMPLATE.map((entry, index) => {
            const next = DRAAIBOEK_TEMPLATE[index + 1];
            const duration = next ? Math.max(15, toMinutes(next.startTime) - toMinutes(entry.startTime)) : 30;
            return { ...entry, duration };
          });
      for (const [index, entry] of template.entries()) {
        if (!await postItem(timelineId, entry, visibleItems.length + index + 1)) throw new Error();
      }
    } catch {
      void dreamDayDialog(lang === "en" ? "The template could not be fully inserted." : "Het voorbeeld kon niet volledig worden toegevoegd.", false);
    } finally {
      setInsertingTemplate(false);
    }
  }

  async function updateItem(itemId: string, patch: Record<string, unknown>) {
    const timeline = visibleSchedules.find(d => d.items.some(item => item.id === itemId));
    if (!timeline) return false;
    const res = await fetch(`/api/weddings/${weddingId}/draaiboek/${timeline.id}/items/${itemId}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (!res.ok) return false;
    const { item } = await res.json();
    setDraaiboeken(current => current.map(schedule => schedule.id === timeline.id
      ? { ...schedule, items: schedule.items.map(row => row.id === itemId ? item : row) }
      : schedule));
    return true;
  }

  async function deleteItem(itemId: string) {
    const timeline = visibleSchedules.find(d => d.items.some(item => item.id === itemId));
    if (!timeline) return false;
    const item = timeline.items.find(row => row.id === itemId);
    removal.remove(itemId, item?.title ?? "Draaiboekitem", { timelineId: timeline.id, itemId });
    return true;
  }

  const dayLabel = (d: Date) =>
    new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "nl-NL", { weekday: "short", day: "numeric", month: "short" }).format(d);

  return (
    <div className="ddp-workspace" style={{ maxWidth: "1100px", margin: "0 auto", padding: "2rem 1.25rem 4rem" }}>
      {/* Header */}
      <div className="mb-6">
        <Link href={`/weddings/${weddingId}`} className="inline-flex items-center gap-1 text-sm mb-4" style={{ color: "var(--muted)" }}>
          {td.backToWedding.replace("{name}", weddingTitle)}
        </Link>
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h1 className="ddp-display" style={{ letterSpacing: "-0.01em" }}>{td.title}</h1>
            <p style={{ fontSize: "var(--text-md)", color: "var(--muted)", marginTop: "2px" }}>{weddingTitle}</p>
          </div>
          <div className="flex gap-2 flex-wrap">
            <button onClick={openCalendarLink} className="ddp-btn-secondary">
              <CalendarPlus className="inline w-3.5 h-3.5 mr-1" />{td.linkCalendar}
            </button>
            <button onClick={exportPdf} disabled={exporting || !activeDraaiboekId} className="ddp-btn-secondary" style={{ whiteSpace: "nowrap" }}>
              <Printer className="inline w-3.5 h-3.5 mr-1" />{exporting ? td.busy : td.exportPdf}
            </button>

          </div>
        </div>
      </div>

      {/* Einddatum instellen/aanpassen — alleen voor het team van de bruiloft */}
      {isPlanner && (
        <div className="mb-4">
          {showDateEditor ? (
            <div className="flex items-center gap-2 flex-wrap">
              <DatePicker
                value={endDateDraft}
                min={weddingDate.split("T")[0]}
                onChange={v => setEndDateDraft(v)}
                className=""
                style={{ ...INPUT_STYLE, width: "auto" }}
              />
              <button onClick={() => saveEndDate(false)} disabled={savingEndDate || !endDateDraft} className="ddp-btn-primary" style={{ fontSize: "var(--text-base)", padding: "0.5rem 1rem" }}>
                {savingEndDate ? td.saving : td.save}
              </button>
              {isMultiDay && (
                <button onClick={() => saveEndDate(true)} disabled={savingEndDate} className="text-xs" style={{ color: "var(--muted)", background: "none", border: "none", cursor: "pointer", textDecoration: "underline" }}>
                  {td.backToSingleDay}
                </button>
              )}
              <button onClick={() => setShowDateEditor(false)} className="text-xs" style={{ color: "var(--muted)", background: "none", border: "none", cursor: "pointer" }}>
                {td.cancel}
              </button>
            </div>
          ) : (
            <button onClick={() => setShowDateEditor(true)} className="text-xs" style={{ color: "var(--gold-deep)", fontWeight: 600, background: "none", border: "none", cursor: "pointer", padding: 0 }}>
              {isMultiDay ? td.editEndDate : td.addEndDatePrompt}
            </button>
          )}
        </div>
      )}

      {/* Dag-tabs (meerdaagse bruiloft) */}
      {isMultiDay && (
        <div className="ddp-scroll-fade ddp-scroll-fade--surface" style={{ marginBottom: "var(--space-7)" }}>
        <div className="flex gap-2 overflow-x-auto" style={{ scrollbarWidth: "none", WebkitOverflowScrolling: "touch" }}>
          {days.map((day, idx) => {
            const active = idx === activeDayIndex;
            return (
              <button
                key={idx}
                onClick={() => setActiveDayIndex(idx)}
                className="flex-shrink-0 px-4 py-2 rounded-full font-medium whitespace-nowrap"
                style={{
                  fontSize: "var(--text-base)",
                  background: active ? "var(--ink)" : "rgba(0,0,0,0.05)",
                  color: active ? "white" : "var(--muted)",
                  border: "none", cursor: "pointer",
                  transition: "background 180ms var(--ease-out), color 180ms var(--ease-out)",
                }}
              >
                {td.dayLabel.replace("{n}", String(idx + 1))} · {dayLabel(new Date(`${day}T12:00:00`))}
              </button>
            );
          })}
        </div>
        </div>
      )}

      {/* Chronologische tijdlijn van de gekozen dag */}
      <div>
        {(isPlanner ? visibleItems.length === 0 : vendorTemplate.length > 0) && (
          <section className="ddp-card mb-4 flex flex-wrap items-center justify-between gap-4">
            {visibleItems.length === 0 && <div>
              <h2 className="mb-1">{td.emptyTitle}</h2>
              <p className="text-sm text-muted">{td.emptyHint}</p>
            </div>}
            <button onClick={insertTemplate} disabled={insertingTemplate} className="ddp-btn-secondary">
              {insertingTemplate ? td.busy : td.insertTemplateBtn}
            </button>
          </section>
        )}
        <DraaiboekGrid
          key={activeDayIndex}
          items={visibleItems}
          initialItemId={initialItemId}
          vendors={vendors}
          canEditItem={canEditItem}
          isPlanner={isPlanner || canCoordinate}
          onUpdateItem={updateItem}
          onDeleteItem={deleteItem}
          onAddItem={addItem}
          onDragStateChange={dragging => { draggingRef.current = dragging; }}
        />
      </div>

      {showCalendarLink && (
        <SpatialOverlay onDismiss={() => setShowCalendarLink(false)}
          style={{ position: "fixed", inset: 0, zIndex: 100, display: "flex", alignItems: "center", justifyContent: "center", padding: "1rem" }}
          onClick={() => setShowCalendarLink(false)}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{ padding: "1.75rem", maxWidth: "460px", width: "100%", }}
          >
            <h2 className="ddp-display" style={{ fontSize: "1.125rem", marginBottom: "var(--space-3)" }}>{td.linkCalendar}</h2>
            <p style={{ fontSize: "var(--text-base)", color: "var(--muted)", marginBottom: "var(--space-6)", lineHeight: 1.5 }}>
              {td.calendarModalIntro}
            </p>
            {loadingCalendarLink ? (
              <p style={{ fontSize: "var(--text-base)", color: "var(--muted)" }}>{td.busy}</p>
            ) : calendarLink ? (
              <>
                <div style={{ display: "flex", gap: "var(--space-3)", marginBottom: "var(--space-6)" }}>
                  <input readOnly value={calendarLink.httpsUrl} style={{ ...INPUT_STYLE, fontSize: "var(--text-sm)" }} onFocus={e => e.target.select()} />
                  <button
                    className="ddp-btn-secondary"
                    style={{ flexShrink: 0 }}
                    onClick={async () => {
                      await navigator.clipboard.writeText(calendarLink.httpsUrl);
                      setCalendarLinkCopied(true);
                      setTimeout(() => setCalendarLinkCopied(false), 2000);
                    }}
                  >
                    {calendarLinkCopied ? td.copied : td.copy}
                  </button>
                </div>
                <a href={calendarLink.webcalUrl} className="ddp-btn-primary" style={{ display: "inline-block", marginBottom: "var(--space-6)", textDecoration: "none" }}>
                  {td.openInCalendarApp}
                </a>
                <p style={{ fontSize: "var(--text-sm)", color: "var(--muted)", lineHeight: 1.6 }}>
                  <strong>{td.googleCalendarLabel}</strong> {td.googleCalendarText}<br />
                  <strong>{td.appleCalendarLabel}</strong> {td.appleCalendarText}<br />
                  <strong>{td.outlookLabel}</strong> {td.outlookText}
                </p>
              </>
            ) : (
              <p style={{ fontSize: "var(--text-base)", color: "var(--muted)" }}>{td.linkFetchFailed}</p>
            )}
            <button onClick={() => setShowCalendarLink(false)} className="ddp-btn-secondary mt-4">{td.close}</button>
          </div>
        </SpatialOverlay>
      )}
    </div>
  );
}
