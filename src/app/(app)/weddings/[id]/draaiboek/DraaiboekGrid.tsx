"use client";

import PreferenceSwitch from "@/components/PreferenceSwitch";
import { useDreamDayDialog } from "@/components/DreamDayDialogs";
import SpatialOverlay from "@/components/SpatialOverlay";
import { useState, useRef, useCallback, useEffect, useLayoutEffect } from "react";
import { X, Check, MapPin, Briefcase, Plus } from "lucide-react";
import { useLang } from "@/components/LangProvider";
import type { T } from "@/lib/i18n";

const PPM = 2; // pixels per minute → 120px per hour
const DAY_START = 6 * 60;  // 06:00
const DAY_END = 23 * 60;   // 23:00
const SNAP = 5;             // snap to 5 min while dragging
const TIME_W = 52;
const HANDLE = 7;
const ITEM_PADDING = 2 * HANDLE + 2;
const MIN_ITEM_WIDTH = 148;

function toMin(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

function toTime(raw: number): string {
  const m = Math.max(0, raw);
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

export type GridItem = {
  id: string;
  startTime: string;
  duration: number;
  title: string;
  sortOrder: number;
  description?: string;
  location?: string;
  vendorId?: string | null;
  visibleVendorIds?: string[];
  notes?: string;
  isPublic?: boolean;
  vendorBookingId?: string | null;
  vendor?: { id: string; name: string; category: string } | null;
};

type Audience = "all" | "vendors" | "private";

function audienceVendorIds(item: GridItem): string[] {
  return item.visibleVendorIds?.length ? item.visibleVendorIds : item.vendorId ? [item.vendorId] : [];
}

function audienceOf(item: GridItem): Audience {
  if (item.isPublic && !item.vendorBookingId) return "all";
  if (audienceVendorIds(item).length > 0) return "vendors";
  return "private";
}

function audienceLabel(item: GridItem, vendors: WeddingVendorRef[], td: T["draaiboek"]): string {
  const audience = audienceOf(item);
  if (audience === "all") return td.audienceAll;
  if (audience === "private") return td.audiencePrivate;
  const ids = audienceVendorIds(item);
  const names = ids.map(id => vendors.find(v => v.vendor.id === id)?.vendor.name).filter(Boolean) as string[];
  if (names.length === 0) return td.audienceSpecificVendor;
  if (names.length === 1) return names[0];
  return td.audienceMorePattern.replace("{name}", names[0]).replace("{n}", String(names.length - 1));
}

export type WeddingVendorRef = {
  id: string;
  vendor: { id: string; name: string; category: string };
};

function AudienceStack({ item, vendors }: { item: GridItem; vendors: WeddingVendorRef[] }) {
  const members = vendors.filter(({ vendor }) => audienceVendorIds(item).includes(vendor.id));
  if (audienceOf(item) !== "vendors" || members.length < 2) return null;
  const names = members.map(({ vendor }) => vendor.name).join(", ");
  return <span className="ddp-member-stack" title={names}>
    <span className="sr-only">{names}</span>
    {members.slice(0, 3).map(({ vendor }) => <span aria-hidden="true" key={vendor.id}>{vendor.name.trim().slice(0, 1)}</span>)}
    {members.length > 3 && <span aria-hidden="true">+{members.length - 3}</span>}
  </span>;
}

function getLayout(items: GridItem[], titleHeights: Record<string, number>) {
  const sorted = [...items].sort((a, b) => toMin(a.startTime) - toMin(b.startTime));
  const result = new Map<string, { col: number; total: number; height: number }>();
  let ends: number[] = [];
  let group: Array<{ id: string; col: number; height: number }> = [];
  let groupEnd = 0;
  let maxColumns = 1;

  function finishGroup() {
    maxColumns = Math.max(maxColumns, ends.length);
    for (const entry of group) result.set(entry.id, { ...entry, total: ends.length });
    ends = [];
    group = [];
  }

  for (const item of sorted) {
    const start = toMin(item.startTime) * PPM;
    const height = Math.max(item.duration * PPM, (titleHeights[item.id] ?? 16) + ITEM_PADDING);
    const end = start + height;
    if (start >= groupEnd && group.length) finishGroup();
    let col = ends.findIndex(previousEnd => previousEnd <= start);
    if (col === -1) col = ends.length;
    ends[col] = end;
    groupEnd = Math.max(groupEnd, end);
    group.push({ id: item.id, col, height });
  }
  finishGroup();
  return { entries: result, maxColumns };
}

const INP: React.CSSProperties = {
  width: "100%", padding: "0.5rem 0.75rem",
  border: "1px solid var(--border)", borderRadius: "8px",
  fontSize: "var(--text-md)", background: "white", outline: "none",
};

type FormData = { startTime: string; endTime: string; title: string; location: string; audience: Audience; vendorIds: string[]; notes: string };

// Onthoudt de laatst gekozen zichtbaarheid, zodat een nieuw item standaard
// dezelfde doelgroep krijgt als het vorige (planners voegen vaak een reeks
// items met dezelfde zichtbaarheid achter elkaar toe).
const LAST_AUDIENCE_KEY = "ddp-draaiboek-last-audience";
function lastAudience(): Audience {
  try {
    const v = localStorage.getItem(LAST_AUDIENCE_KEY);
    if (v === "all" || v === "vendors" || v === "private") return v;
  } catch {}
  return "all";
}

function Modal({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prevOverflow; };
  }, []);

  return (
    <SpatialOverlay onDismiss={onClose}
      onClick={onClose}
      style={{
        position: "fixed", inset: 0, zIndex: 100,
        display: "flex", alignItems: "flex-end", justifyContent: "center",
        padding: 0,
      }}
      className="ddp-modal-overlay"
    >
      <div
        onClick={e => e.stopPropagation()}
        className="ddp-modal-panel ddp-modal-panel--form"
        style={{
          width: "100%",
          maxWidth: "480px",
          maxHeight: "88vh",
          overflowY: "auto",
          padding: "1.25rem 1.25rem calc(1.25rem + env(safe-area-inset-bottom))",
        }}
      >
        {children}
      </div>
    </SpatialOverlay>
  );
}

function ItemForm({ init, canShare, vendorOwned = false, vendors, onSave, onCancel, onDelete, saving, t }: {
  init: FormData;
  canShare: boolean;
  vendorOwned?: boolean;
  vendors: WeddingVendorRef[];
  onSave: (d: FormData) => void;
  onCancel: () => void;
  onDelete?: () => void;
  saving: boolean;
  t: T;
}) {
  const td = t.draaiboek;
  const [f, setF] = useState(init);
  const set = (k: "startTime" | "endTime" | "title" | "location" | "notes", v: string) => setF(p => ({ ...p, [k]: v }));
  const setAudience = (audience: Audience) => setF(p => ({ ...p, audience, vendorIds: audience === "vendors" ? p.vendorIds : [] }));
  const toggleVendor = (id: string) => setF(p => ({
    ...p,
    vendorIds: p.vendorIds.includes(id) ? p.vendorIds.filter(v => v !== id) : [...p.vendorIds, id],
  }));

  const AUDIENCE_OPTIONS: { value: Audience; label: string; hint: string }[] = [
    { value: "all", label: td.audienceAll, hint: td.audienceAllHint },
    { value: "vendors", label: td.audienceVendorsLabel, hint: td.audienceVendorsHint },
    { value: "private", label: td.audiencePrivate, hint: td.audiencePrivateHint },
  ];

  return (
    <Modal onClose={onCancel}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "var(--space-6)" }}>
        <h3 style={{ fontSize: "var(--text-xl)" }}>
          {init.title ? td.editItem : td.addItem}
        </h3>
        <button onClick={onCancel} aria-label={td.close} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--muted-light)", padding: "4px", display: "flex" }}>
          <X className="w-5 h-5" />
        </button>
      </div>
      <div style={{ display: "grid", gap: "var(--space-5)" }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "var(--space-5)" }}>
          <label style={{ fontSize: "var(--text-sm)", fontWeight: 600 }}>
            {td.from}<br />
            <input type="time" value={f.startTime} onChange={e => set("startTime", e.target.value)} style={{ ...INP, marginTop: "var(--space-1)" }} />
          </label>
          <label style={{ fontSize: "var(--text-sm)", fontWeight: 600 }}>
            {td.to}<br />
            <input type="time" value={f.endTime} onChange={e => set("endTime", e.target.value)} style={{ ...INP, marginTop: "var(--space-1)" }} />
          </label>
        </div>
        <label style={{ fontSize: "var(--text-sm)", fontWeight: 600 }}>
          {td.titleLabel}<br />
          <input value={f.title} onChange={e => set("title", e.target.value)} placeholder={td.titlePlaceholder} style={{ ...INP, marginTop: "var(--space-1)" }} />
        </label>
        <label style={{ fontSize: "var(--text-sm)", fontWeight: 600 }}>
          {td.location}<br />
          <input value={f.location} onChange={e => set("location", e.target.value)} placeholder={td.locationPlaceholder} style={{ ...INP, marginTop: "var(--space-1)" }} />
        </label>

        {canShare && <div>
          <p style={{ fontSize: "var(--text-sm)", fontWeight: 600, marginBottom: "0.4rem" }}>{td.visibleForLabel}</p>
          {vendorOwned && <p className="mb-2 text-sm text-muted">{td.vendorOwnerVisibility}</p>}
          <div style={{ display: "flex", flexDirection: "column", border: "1px solid var(--border)", borderRadius: "10px", overflow: "hidden" }}>
            {AUDIENCE_OPTIONS.filter(opt => !vendorOwned || opt.value !== "all").map((opt, i) => {
              const active = f.audience === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setAudience(opt.value)}
                  style={{
                    textAlign: "left", padding: "0.625rem 0.875rem",
                    background: active ? "var(--sand)" : "white",
                    border: "none", cursor: "pointer",
                    borderTop: i === 0 ? "none" : "1px solid var(--border)",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)" }}>
                    <span style={{
                      width: 16, height: 16, borderRadius: "50%", flexShrink: 0,
                      border: `1.5px solid ${active ? "var(--gold-deep)" : "var(--muted-light)"}`,
                      display: "flex", alignItems: "center", justifyContent: "center",
                    }}>
                      {active && <span style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--gold-deep)" }} />}
                    </span>
                    <span style={{ fontSize: "var(--text-base)", fontWeight: active ? 700 : 500, color: active ? "var(--gold-deep)" : "var(--foreground)" }}>
                      {opt.label}
                    </span>
                  </div>
                  <p style={{ fontSize: "var(--text-xs)", color: "var(--muted)", marginTop: "2px", marginLeft: "var(--space-8)" }}>{opt.hint}</p>
                </button>
              );
            })}
          </div>

          {f.audience === "vendors" && (
            <div style={{ marginTop: "var(--space-3)", border: "1px solid var(--border)", borderRadius: "10px", maxHeight: "180px", overflowY: "auto" }}>
              {vendors.length === 0 ? (
                <p style={{ fontSize: "var(--text-sm)", color: "var(--muted)", padding: "0.75rem" }}>{td.noVendorsLinked}</p>
              ) : vendors.map((v, i) => {
                const checked = f.vendorIds.includes(v.vendor.id);
                return (
                  <label
                    key={v.vendor.id}
                    style={{
                      display: "flex", alignItems: "center", gap: "var(--space-4)",
                      padding: "0.625rem 0.875rem", cursor: "pointer",
                      borderTop: i === 0 ? "none" : "1px solid var(--border)",
                      background: checked ? "var(--sand)" : "white",
                    }}
                  >
                    <input type="checkbox" checked={checked} onChange={() => toggleVendor(v.vendor.id)} style={{ width: 16, height: 16, accentColor: "var(--gold-deep)" }} />
                    <span style={{ fontSize: "var(--text-base)", fontWeight: checked ? 600 : 500 }}>{v.vendor.name}</span>
                    <span style={{ fontSize: "var(--text-xs)", color: "var(--muted)", textTransform: "capitalize" }}>{v.vendor.category}</span>
                  </label>
                );
              })}
            </div>
          )}
        </div>}

        <label style={{ fontSize: "var(--text-sm)", fontWeight: 600 }}>
          {td.notes}<br />
          <input value={f.notes} onChange={e => set("notes", e.target.value)} placeholder={td.notesPlaceholder} style={{ ...INP, marginTop: "var(--space-1)" }} />
        </label>
        <div style={{ display: "flex", gap: "var(--space-3)" }}>
          <button
            onClick={() => { if (f.title.trim()) onSave(f); }}
            disabled={saving || !f.title.trim()}
            className="ddp-btn-primary"
            style={{ display: "inline-flex", alignItems: "center", gap: "var(--space-2)" }}
          >
            <Check className="w-3.5 h-3.5" />{saving ? td.saving : td.save}
          </button>
          <button onClick={onCancel} className="ddp-btn-secondary">{td.cancel}</button>
          {onDelete && <button onClick={onDelete} className="ddp-btn-ghost" disabled={saving} style={{ color: "var(--danger)" }}>{td.delete}</button>}
        </div>
      </div>
    </Modal>
  );
}

type DragState = { type: "move" | "top" | "bot"; id: string; y0: number; s0: number; d0: number };

interface Props {
  items: GridItem[];
  initialItemId?: string;
  vendors: WeddingVendorRef[];
  canEditItem: (item: GridItem) => boolean;
  isPlanner: boolean;
  onUpdateItem: (id: string, patch: Record<string, unknown>) => Promise<boolean>;
  onDeleteItem: (id: string) => Promise<boolean>;
  onAddItem: (data: Record<string, unknown>) => Promise<boolean>;
  onDragStateChange?: (dragging: boolean) => void;
}

export default function DraaiboekGrid({
  items, vendors, canEditItem, isPlanner, initialItemId,
  onUpdateItem, onDeleteItem, onAddItem, onDragStateChange,
}: Props) {
  const dreamDayDialog = useDreamDayDialog();
  const { t, lang } = useLang();
  const td = t.draaiboek;
  const draftRef = useRef<GridItem[]>(items);
  const [display, setDisplay] = useState<GridItem[]>(items);
  const initialItem = items.find(item => item.id === initialItemId);
  const [selected, setSelected] = useState<string | null>(initialItem?.id ?? null);
  const [formMode, setFormMode] = useState<"add" | "edit" | null>(() => initialItem && canEditItem(initialItem) ? "edit" : null);
  const saveError = lang === "en" ? "The item could not be saved." : "Het draaiboekitem kon niet worden opgeslagen.";
  const deleteError = lang === "en" ? "The item could not be deleted." : "Het draaiboekitem kon niet worden verwijderd.";
  const [newTime, setNewTime] = useState("09:00");
  const [showGrid, setShowGrid] = useState(false);
  const [moveEnabled, setMoveEnabled] = useState(false);
  const [saving, setSaving] = useState(false);
  const drag = useRef<DragState | null>(null);
  const didDrag = useRef(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => { draftRef.current = items; setDisplay([...items]); }, [items]);

  const dayStart = items.reduce((start, item) => Math.min(start, Math.floor(toMin(item.startTime) / 60) * 60), DAY_START);
  const dayEnd = items.reduce((end, item) => Math.max(end, Math.min(24 * 60, Math.ceil((toMin(item.startTime) + item.duration) / 60) * 60)), DAY_END);
  const H = (dayEnd - dayStart) * PPM;
  const hours = Array.from({ length: (dayEnd - dayStart) / 60 + 1 }, (_, i) => dayStart + i * 60);
  const [titleHeights, setTitleHeights] = useState<Record<string, number>>({});

  useLayoutEffect(() => {
    if (!showGrid || !containerRef.current) return;
    const titles = Array.from(containerRef.current.querySelectorAll<HTMLElement>("[data-grid-title]"));
    const measure = () => {
      const next = Object.fromEntries(titles.map(title => [title.dataset.gridTitle!, Math.ceil(title.offsetHeight)]));
      setTitleHeights(previous => Object.keys(previous).length === titles.length &&
        Object.entries(next).every(([id, height]) => previous[id] === height) ? previous : next);
    };
    const observer = new ResizeObserver(measure);
    titles.forEach(title => observer.observe(title));
    measure();
    return () => observer.disconnect();
  }, [showGrid, display]);

  const onMove = useCallback((e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dy = e.clientY - d.y0;
    if (!didDrag.current && Math.abs(dy) < 4) return;
    didDrag.current = true;
    const dmin = Math.round(dy / PPM / SNAP) * SNAP;
    const next = draftRef.current.map(it => {
      if (it.id !== d.id) return it;
      if (d.type === "move") {
        const ns = Math.max(dayStart, Math.min(dayEnd - d.d0, d.s0 + dmin));
        return { ...it, startTime: toTime(ns), duration: d.d0 };
      } else if (d.type === "top") {
        const ns = Math.max(dayStart, Math.min(d.s0 + d.d0 - SNAP, d.s0 + dmin));
        return { ...it, startTime: toTime(ns), duration: Math.max(SNAP, d.s0 + d.d0 - ns) };
      } else {
        return { ...it, duration: Math.min(dayEnd - d.s0, Math.max(SNAP, d.d0 + dmin)) };
      }
    });
    draftRef.current = next;
    setDisplay([...next]);
  }, [dayStart, dayEnd]);

  const onUp = useCallback(async (event: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    document.removeEventListener("pointermove", onMove);
    document.removeEventListener("pointerup", onUp);
    document.removeEventListener("pointercancel", onUp);
    onDragStateChange?.(false);

    const it = draftRef.current.find(i => i.id === d.id);
    if (!it) return;
    const origTime = toTime(d.s0);
    if (it.startTime !== origTime || it.duration !== d.d0) {
      if (event.type !== "pointercancel") {
        const saved = await onUpdateItem(it.id, { startTime: it.startTime, duration: it.duration }).catch(() => false);
        if (saved) {
          setTimeout(() => { didDrag.current = false; }, 10);
          return;
        }
        void dreamDayDialog(saveError, false);
      }
      // Restore the original position after cancellation or an unsuccessful save.
      const restored = draftRef.current.map(item => item.id === it.id ? { ...item, startTime: origTime, duration: d.d0 } : item);
      draftRef.current = restored;
      setDisplay(restored);
    }
    setTimeout(() => { didDrag.current = false; }, 10);
  }, [onMove, onUpdateItem, onDragStateChange, dreamDayDialog, saveError]);

  function startDrag(e: React.PointerEvent, it: GridItem, type: DragState["type"]) {
    if (!moveEnabled || e.button !== 0) return;
    e.stopPropagation();
    didDrag.current = false;
    drag.current = { type, id: it.id, y0: e.clientY, s0: toMin(it.startTime), d0: it.duration };
    onDragStateChange?.(true);
    document.addEventListener("pointermove", onMove);
    document.addEventListener("pointerup", onUp);
    document.addEventListener("pointercancel", onUp);
  }

  function handleGridClick(e: React.MouseEvent) {
    if (!isPlanner || !moveEnabled || didDrag.current) return;
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const y = e.clientY - rect.top;
    const raw = Math.round((y / PPM + dayStart) / SNAP) * SNAP;
    setNewTime(toTime(Math.max(dayStart, Math.min(dayEnd - 30, raw))));
    setSelected(null);
    setFormMode("add");
  }

  function endMin(t: string, dur: number) { return toTime(toMin(t) + dur); }

  function addEndTime() {
    const m = toMin(newTime) + 30;
    return `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  }

  function closeItem() {
    setSelected(null);
    setFormMode(null);
  }

  async function saveItem(f: FormData, id?: string) {
    setSaving(true);
    try {
      const patch = {
        startTime: f.startTime,
        duration: Math.max(SNAP, toMin(f.endTime) - toMin(f.startTime)),
        title: f.title,
        location: f.location || null,
        vendorIds: f.audience === "vendors" ? f.vendorIds : [],
        isPublic: f.audience === "all",
        notes: f.notes || null,
      };
      const saved = id ? await onUpdateItem(id, patch) : await onAddItem(patch);
      if (!saved) throw new Error();
      try { localStorage.setItem(LAST_AUDIENCE_KEY, f.audience); } catch {}
      closeItem();
    } catch {
      void dreamDayDialog(saveError, false);
    } finally {
      setSaving(false);
    }
  }

  async function del(id: string) {
    if (!await dreamDayDialog(td.confirmDeleteItem)) return;
    setSaving(true);
    try {
      if (!(await onDeleteItem(id))) throw new Error();
      closeItem();
    } catch {
      void dreamDayDialog(deleteError, false);
    } finally {
      setSaving(false);
    }
  }

  const { entries, maxColumns } = getLayout(display, titleHeights);
  const gridHeight = display.reduce((height, item) => Math.max(height,
    (toMin(item.startTime) - dayStart) * PPM + (entries.get(item.id)?.height ?? 0) + 2), H + 10);
  const selItem = selected ? display.find(i => i.id === selected) ?? null : null;

  // 10-min grid lines
  const tenMinLines = Array.from({ length: (dayEnd - dayStart) / 10 }, (_, i) => i * 10);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-6)" }}>
      {/* Add form */}
      {formMode === "add" && (
        <ItemForm
          init={{ startTime: newTime, endTime: addEndTime(), title: "", location: "", audience: lastAudience(), vendorIds: [], notes: "" }}
          canShare={isPlanner}
          vendors={vendors}
          onSave={f => saveItem(f)}
          onCancel={() => { if (!saving) closeItem(); }}
          saving={saving}
          t={t}
        />
      )}

      {/* Edit form */}
      {formMode === "edit" && selItem && (
        <ItemForm
          init={{
            startTime: selItem.startTime,
            endTime: toTime(Math.min(24 * 60 - 1, toMin(selItem.startTime) + selItem.duration)),
            title: selItem.title,
            location: selItem.location ?? "",
            audience: audienceOf(selItem),
            vendorIds: audienceVendorIds(selItem),
            notes: selItem.notes ?? "",
          }}
          canShare={isPlanner}
          vendorOwned={Boolean(selItem.vendorBookingId)}
          vendors={vendors}
          onSave={f => saveItem(f, selItem.id)}
          onDelete={() => del(selItem.id)}
          onCancel={() => { if (!saving) closeItem(); }}
          saving={saving}
          t={t}
        />
      )}

      {selItem && formMode === null && (
        <Modal onClose={closeItem}>
          <div className="space-y-3">
            <h2>{selItem.title}</h2>
            <p>{selItem.startTime} – {endMin(selItem.startTime, selItem.duration)}</p>
            {selItem.location && <p><MapPin className="mr-1 inline h-4 w-4" />{selItem.location}</p>}
            <p className="text-muted"><Briefcase className="mr-1 inline h-4 w-4" />{audienceLabel(selItem, vendors, td)}</p>
            {selItem.notes && <p className="whitespace-pre-wrap">{selItem.notes}</p>}
            <button onClick={closeItem} className="ddp-btn-secondary">{td.close}</button>
          </div>
        </Modal>
      )}

      {/* Hint + expliciete toevoeg-knop (belangrijk op mobiel, waar precies tikken op het raster lastig is) */}
      {!formMode && !selItem && (
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex flex-wrap gap-2">
            <button type="button" className="ddp-btn-secondary" aria-pressed={showGrid}
              onClick={() => { setShowGrid(!showGrid); setMoveEnabled(false); }}>
              {showGrid ? "Lijst tonen" : "Tijdrooster tonen"}
            </button>
            {showGrid && display.some(canEditItem) && (
              <label className="ddp-switch-row">
                <PreferenceSwitch label="Items verplaatsen" checked={moveEnabled} onChange={setMoveEnabled} />
                Items verplaatsen
              </label>
            )}
          </div>
          <button
            onClick={() => { setNewTime("09:00"); setSelected(null); setFormMode("add"); }}
            className="ddp-btn-secondary"
            style={{ display: "inline-flex", alignItems: "center", gap: "var(--space-2)", flexShrink: 0 }}
          >
            <Plus className="w-3.5 h-3.5" />{td.addItemLabel}
          </button>
        </div>
      )}

      {!showGrid && (
        <div className="ddp-card ddp-card-glass overflow-hidden">
          {display.length === 0 && <p className="text-sm text-muted">{td.emptyTitle}</p>}
          {[...display].sort((a, b) => a.startTime.localeCompare(b.startTime)).map(item => (
            <button key={item.id} type="button" aria-haspopup="dialog" className="ddp-schedule-row"
              onClick={() => { setSelected(item.id); setFormMode(canEditItem(item) ? "edit" : null); }}>
              <span className="ddp-schedule-time">{item.startTime} – {endMin(item.startTime, item.duration)}</span>
              <span className="min-w-0">
                <span className="block break-words">{item.title}</span>
                <span className="block text-xs text-muted break-words">
                  <AudienceStack item={item} vendors={vendors} />
                  {[item.location, audienceLabel(item, vendors, td)].filter(Boolean).join(" · ")}
                </span>
              </span>
            </button>
          ))}
        </div>
      )}

      {/* Grid */}
      {showGrid && <div className="flex min-w-0 overflow-x-auto select-none" role="region" aria-label="Tijdrooster" tabIndex={0}>
        {/* Time labels */}
        <div style={{ width: TIME_W, flexShrink: 0, position: "relative", height: H, pointerEvents: "none" }}>
          {hours.map(min => (
            <div key={min} style={{
              position: "absolute",
              top: (min - dayStart) * PPM - 7,
              right: 8,
              fontSize: "var(--text-2xs)",
              fontWeight: 700,
              color: "var(--muted)",
              lineHeight: 1,
            }}>
              {String(Math.floor(min / 60)).padStart(2, "0")}:{String(min % 60).padStart(2, "0")}
            </div>
          ))}
        </div>

        {/* Grid + items */}
        <div
          ref={containerRef}
          onClick={handleGridClick}
          style={{
            flex: 1,
            position: "relative",
            minWidth: maxColumns * MIN_ITEM_WIDTH,
            height: gridHeight,
            background: "white",
            borderRadius: "12px",
            border: "1px solid var(--border)",
            overflow: "hidden",
            cursor: isPlanner ? "crosshair" : "default",
          }}
        >
          {/* Grid lines */}
          {tenMinLines.map(offset => {
            const isHour = offset % 60 === 0;
            return (
              <div key={offset} style={{
                position: "absolute",
                top: offset * PPM,
                left: 0,
                right: 0,
                height: 0,
                borderTop: isHour ? "1.5px solid var(--border)" : "1px solid #f0ece8",
                pointerEvents: "none",
                zIndex: 0,
              }} />
            );
          })}
          <div style={{ position: "absolute", top: H, left: 0, right: 0, borderTop: "1.5px solid var(--border)", pointerEvents: "none" }} />

          {/* Hour labels on grid */}
          {hours.map(min => (
            <div key={`lbl-${min}`} style={{
              position: "absolute",
              top: (min - dayStart) * PPM + 2,
              left: 4,
              fontSize: "var(--text-3xs)",
              color: "#d4cdc8",
              lineHeight: 1,
              pointerEvents: "none",
              zIndex: 0,
            }}>
              {String(Math.floor(min / 60)).padStart(2, "0")}:00
            </div>
          ))}

          {/* Items */}
          {display.map(item => {
            const sm = toMin(item.startTime);
            const l = entries.get(item.id);
            if (!l) return null;
            const top = (sm - dayStart) * PPM;
            const height = l.height;
            const editable = canEditItem(item);
            const movable = editable && moveEnabled;
            const isSel = selected === item.id;
            const endStr = endMin(item.startTime, item.duration);
            const hasVendor = !!item.vendor;
            const borderColor = hasVendor ? "var(--primary)" : "var(--gold-deep)";
            const bgColor = hasVendor ? "var(--sand)" : "var(--surface)";

            return (
              <div
                key={item.id}
                role="button"
                tabIndex={0}
                aria-label={item.title}
                title={`${item.startTime} – ${endStr} · ${item.title}`}
                aria-haspopup="dialog"
                onClick={e => {
                  e.stopPropagation();
                  if (!didDrag.current) {
                    setSelected(item.id);
                    setFormMode(editable ? "edit" : null);
                  }
                }}
                onKeyDown={event => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    event.currentTarget.click();
                  }
                }}
                style={{
                  position: "absolute",
                  top,
                  height,
                  left: `calc(${(l.col / l.total) * 100}% + 2px)`,
                  width: `calc(${(1 / l.total) * 100}% - 4px)`,
                  background: bgColor,
                  border: "1px solid var(--border)",
                  borderInlineStart: `3px solid ${borderColor}`,
                  borderRadius: "8px",
                  zIndex: isSel ? 10 : 2,
                  overflow: "hidden",
                  boxShadow: isSel ? "var(--shadow-card)" : undefined,
                  cursor: movable ? "grab" : "pointer",
                  transition: drag.current?.id === item.id ? "none" : "box-shadow 0.15s",
                }}
              >
                {/* Top resize handle */}
                {movable && (
                  <div
                    onPointerDown={e => startDrag(e, item, "top")}
                    title={td.adjustStartTime}
                    style={{
                      position: "absolute", top: 0, left: 0, right: 0, height: HANDLE,
                      cursor: "n-resize", zIndex: 4, touchAction: "none",
                      background: "linear-gradient(to bottom, rgba(0,0,0,0.1), transparent)",
                      borderRadius: "6px 6px 0 0",
                    }}
                  />
                )}

                {/* Body — drag to move */}
                <div
                  onPointerDown={movable ? e => startDrag(e, item, "move") : undefined}
                  style={{
                    position: "absolute",
                    top: HANDLE, bottom: HANDLE, left: 0, right: 0,
                    padding: "0 6px",
                    containerType: "inline-size",
                    cursor: movable ? "grab" : "default",
                    touchAction: movable ? "none" : undefined,
                  }}
                >
                  <div data-grid-title={item.id} className="text-xs font-medium leading-tight" style={{ overflowWrap: "anywhere" }}>
                    {item.title}
                  </div>
                  {height >= (titleHeights[item.id] ?? 16) + ITEM_PADDING + 15 && (
                    <div className="ddp-grid-item-times truncate text-muted">
                      {item.startTime} – {endStr}{item.vendor ? ` · ${item.vendor.name}` : ""}
                    </div>
                  )}
                </div>

                {/* Bottom resize handle */}
                {movable && (
                  <div
                    onPointerDown={e => startDrag(e, item, "bot")}
                    title={td.adjustEndTime}
                    style={{
                      position: "absolute", bottom: 0, left: 0, right: 0, height: HANDLE,
                      cursor: "s-resize", zIndex: 4, touchAction: "none",
                      background: "linear-gradient(to top, rgba(0,0,0,0.1), transparent)",
                      borderRadius: "0 0 6px 6px",
                    }}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>}
    </div>
  );
}
