"use client";

import { LoadingSkeleton } from "@/components/Skeleton";
import { useUndoRemoval } from "@/components/UndoRemoval";

import { useDreamDayDialog } from "@/components/DreamDayDialogs";
import { useState, useEffect } from "react";
import Link from "next/link";
import { Plus, Trash2 } from "lucide-react";
import DatePicker from "@/components/DatePicker";
import { formatDateRange } from "@/lib/dateRange";
import { useLang } from "@/components/LangProvider";

type Invite = {
  id: string;
  email1: string;
  email2: string | null;
  weddingDate: string;
  weddingTitle: string | null;
  notes: string | null;
  weddingId: string | null;
  wedding: { id: string; title: string; date: string; endDate?: string | null } | null;
  createdAt: string;
  source?: "invite" | "direct";
  vendorStatus?: string;
  portalAccess?: boolean | null;
};

const VENDOR_STATUS_COLORS: Record<string, string> = {
  lead: "var(--gold-deep)", confirmed: "var(--gold-deep)", booked: "var(--gold-deep)", quote_received: "var(--foreground)",
  declined: "var(--muted-light)", interest: "var(--muted)", ready: "var(--gold-deep)", in_progress: "var(--foreground)",
  invited: "var(--muted)", contacted: "var(--muted)", completed: "var(--muted-light)", pending: "var(--muted)",
};

const INP: React.CSSProperties = {
  width: "100%", padding: "0.625rem 0.875rem",
  border: "1px solid var(--border)", borderRadius: "10px",
  fontSize: "var(--text-md)", background: "white", outline: "none",
};

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("nl-NL", { day: "numeric", month: "long", year: "numeric" });
}

export default function MijnBruiloftenPage() {
  const dreamDayDialog = useDreamDayDialog();
  const { t } = useLang();
  const tm = t.myWeddings;
  const VENDOR_STATUS_LABELS: Record<string, string> = tm.vendorStatusLabels;
  const [invites, setInvites] = useState<Invite[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [form, setForm] = useState({ email1: "", email2: "", weddingDate: "", weddingTitle: "", notes: "" });
  const [invitingId, setInvitingId] = useState<string | null>(null);
  const [invitedIds, setInvitedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    const timeout = setTimeout(() => setLoading(false), 5000);
    fetch("/api/vendor/weddings").then(r => r.json()).then((wData) => {
      clearTimeout(timeout);
      setInvites(wData.invites ?? []);
    }).catch(() => { clearTimeout(timeout); }).finally(() => setLoading(false));
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");
    const res = await fetch("/api/vendor/weddings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? tm.genericError);
    } else {
      setInvites(prev => [data.invite, ...prev]);
      setForm({ email1: "", email2: "", weddingDate: "", weddingTitle: "", notes: "" });
      setShowForm(false);
      setSuccess(data.pendingApproval
        ? tm.pendingApprovalMsg
        : data.matched
        ? tm.matchedMsg
        : tm.createdMsg
      );
    }
    setSaving(false);
  }

  async function handleInvite(weddingId: string) {
    setInvitingId(weddingId);
    try {
      const res = await fetch(`/api/vendor/weddings/wedding/${weddingId}/invite`, { method: "POST" });
      if (res.ok) setInvitedIds(prev => new Set(prev).add(weddingId));
      else { const d = await res.json().catch(() => ({})); void dreamDayDialog(d.error ?? tm.inviteFailed, false); }
    } finally {
      setInvitingId(null);
    }
  }

  const removal = useUndoRemoval("mijn-bruiloften", async (id: string) => {
    const result = await fetch(`/api/vendor/weddings/${id}`, { method: "DELETE" });
    if (!result.ok) throw new Error();
    setInvites(prev => prev.filter(i => i.id !== id));
  });

  async function handleDelete(id: string) {
    if (!await dreamDayDialog(tm.confirmDeleteInvite)) return;
    removal.remove(id, "Uitnodiging", id);

  }

  const set = (k: keyof typeof form, v: string) => setForm(p => ({ ...p, [k]: v }));

  return (
    <div className="ddp-workspace" style={{ maxWidth: "760px", margin: "0 auto", padding: "2rem 1.25rem 4rem" }}>
      <div className="flex items-start justify-between gap-4 mb-6 flex-wrap">
        <div>
          <h1 className="ddp-display" style={{ letterSpacing: "-0.01em", color: "var(--foreground)" }}>{tm.title}</h1>
          <p style={{ fontSize: "var(--text-md)", color: "var(--muted)", marginTop: "2px" }}>
            {tm.intro}
          </p>
        </div>
        <button
          onClick={() => { setShowForm(!showForm); setSuccess(""); }}
          className="ddp-btn-primary inline-flex items-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5" /> {tm.register}
        </button>
      </div>

      {success && (
        <div style={{ padding: "0.875rem 1rem", borderRadius: "0 10px 10px 0", background: "var(--sand)", borderLeft: "3px solid var(--gold)", color: "var(--foreground)", fontSize: "var(--text-md)", marginBottom: "var(--space-6)" }}>
          {success}
        </div>
      )}

      {/* Form */}
      {showForm && (
        <form onSubmit={handleSubmit} className="ddp-card mb-6" style={{ padding: "1.5rem" }}>
          <h2 style={{ fontSize: "var(--text-xl)", marginBottom: "var(--space-7)" }}>{tm.formTitle}</h2>
          <div style={{ display: "grid", gap: "var(--space-6)" }}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "var(--space-5)" }}>
              <label style={{ fontSize: "var(--text-sm)", fontWeight: 600 }}>
                {tm.email1Label}<br />
                <input type="email" required value={form.email1} onChange={e => set("email1", e.target.value)} placeholder={tm.email1Placeholder} style={{ ...INP, marginTop: "0.3rem" }} />
              </label>
              <label style={{ fontSize: "var(--text-sm)", fontWeight: 600 }}>
                {tm.email2Label}<br />
                <input type="email" value={form.email2} onChange={e => set("email2", e.target.value)} placeholder={tm.email2Placeholder} style={{ ...INP, marginTop: "0.3rem" }} />
              </label>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "var(--space-5)" }}>
              <label style={{ fontSize: "var(--text-sm)", fontWeight: 600 }}>
                {tm.dateLabel}<br />
                <DatePicker value={form.weddingDate} onChange={v => set("weddingDate", v)} className="" style={{ ...INP, marginTop: "0.3rem" }} />
              </label>
              <label style={{ fontSize: "var(--text-sm)", fontWeight: 600 }}>
                {tm.weddingTitleLabel}<br />
                <input value={form.weddingTitle} onChange={e => set("weddingTitle", e.target.value)} placeholder={tm.weddingTitlePlaceholder} style={{ ...INP, marginTop: "0.3rem" }} />
              </label>
            </div>
            <label style={{ fontSize: "var(--text-sm)", fontWeight: 600 }}>
              {tm.notesLabel}<br />
              <input value={form.notes} onChange={e => set("notes", e.target.value)} placeholder={tm.notesPlaceholder} style={{ ...INP, marginTop: "0.3rem" }} />
            </label>
            {error && <p style={{ fontSize: "var(--text-md)", color: "var(--danger)" }}>{error}</p>}
            <div style={{ display: "flex", gap: "var(--space-3)" }}>
              <button type="submit" disabled={saving} className="ddp-btn-primary">
                {saving ? tm.saving : tm.registerSubmit}
              </button>
              <button type="button" onClick={() => setShowForm(false)} className="ddp-btn-secondary">{tm.cancel}</button>
            </div>
          </div>
        </form>
      )}

      {/* List */}
      {loading ? (
        <LoadingSkeleton layout="rows" label={tm.loading} />
      ) : invites.length === 0 ? (
        <div className="text-center py-16" style={{ color: "var(--muted)", borderTop: "1px solid var(--border)" }}>
          <p style={{ fontWeight: 600, marginBottom: "var(--space-3)" }}>{tm.noneTitle}</p>
          <p style={{ fontSize: "var(--text-md)" }}>{tm.noneHint}</p>
        </div>
      ) : (
        <div style={{ borderTop: "1px solid var(--border)" }}>
          {invites.filter(invite => !removal.hidden.has(invite.id)).map(invite => {
            const linked = !!invite.weddingId;
            const pending = linked && invite.portalAccess === false;
            const canOpen = linked && !pending;
            const dateLabel = invite.wedding
              ? formatDateRange(new Date(invite.wedding.date), invite.wedding.endDate ? new Date(invite.wedding.endDate) : null)
              : formatDate(invite.weddingDate);
            return (
              <div key={invite.id} className="dash-row" style={{ cursor: canOpen ? "pointer" : "default", alignItems: "flex-start" }}
                onClick={() => { if (canOpen && invite.weddingId) window.location.href = `/weddings/${invite.weddingId}`; }}>
                <div style={{ display: "flex", alignItems: "flex-start", gap: "var(--space-6)", width: "100%" }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="ddp-display" style={{ fontWeight: 700, fontSize: "var(--text-xl)" }}>
                      {invite.weddingTitle ?? dateLabel}
                    </div>
                    <div style={{ fontSize: "var(--text-base)", color: "var(--muted)", marginTop: "2px" }}>
                      {dateLabel} · {invite.email1}{invite.email2 ? ` & ${invite.email2}` : ""}
                    </div>
                    {invite.notes && (
                      <div style={{ fontSize: "var(--text-base)", color: "var(--muted)", marginTop: "4px" }}>{invite.notes}</div>
                    )}
                    <div style={{ marginTop: "6px", display: "flex", gap: "6px", flexWrap: "wrap" }}>
                      {pending ? (
                        <span style={{ fontSize: "var(--text-xs)", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--gold-deep)" }}>
                          {tm.waitingApproval}
                        </span>
                      ) : linked ? (
                        <span style={{ fontSize: "var(--text-xs)", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--gold-deep)" }}>
                          {tm.linkedStatus}
                        </span>
                      ) : (
                        <span style={{ fontSize: "var(--text-xs)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--muted-light)" }}>
                          {tm.notLinkedStatus}
                        </span>
                      )}
                      {invite.vendorStatus && (
                        <span style={{ fontSize: "var(--text-xs)", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", color: VENDOR_STATUS_COLORS[invite.vendorStatus] ?? "var(--muted)" }}>
                          {VENDOR_STATUS_LABELS[invite.vendorStatus] ?? invite.vendorStatus}
                        </span>
                      )}
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: "var(--space-3)", alignItems: "center", flexShrink: 0 }} onClick={(e) => e.stopPropagation()}>
                    {canOpen && (
                      <Link
                        href={`/weddings/${invite.weddingId}`}
                        style={{ fontSize: "var(--text-base)", color: "var(--gold-deep)", fontWeight: 600, textDecoration: "none" }}
                      >
                        {tm.dashboard}
                      </Link>
                    )}
                    {canOpen && (
                      <button
                        onClick={() => handleInvite(invite.weddingId!)}
                        disabled={invitingId === invite.weddingId || invitedIds.has(invite.weddingId!)}
                        style={{ fontSize: "var(--text-base)", color: "var(--primary)", background: "none", border: "none", cursor: "pointer", fontWeight: 600 }}
                      >
                        {invitedIds.has(invite.weddingId!) ? tm.inviteSent : invitingId === invite.weddingId ? tm.invitingBusy : tm.invite}
                      </button>
                    )}
                    <button onClick={() => handleDelete(invite.id)} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--muted)", padding: "4px", display: "flex" }}>
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
