"use client";

import { useDreamDayDialog } from "@/components/DreamDayDialogs";
import React, { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { Search, Trash2, Mail, Edit2, Check, X, Upload, ChevronDown, Save, Star, Eye, MessageSquare } from "lucide-react";
import { useLang } from "@/components/LangProvider";
import AdminNotes from "@/components/AdminNotes";

type User = {
  id: string;
  name: string;
  email: string;
  role: string;
  vendorType: string | null;
  isPremium: boolean;
  hasPassword: boolean;
  createdAt: string;
  stripeSubscriptionId: string | null;
  stripeCancelAtPeriodEnd: boolean;
  stripeCurrentPeriodEnd: string | null;
  stripePaymentFailedAt: string | null;
};

const ROLE_COLOR: Record<string, string> = {
  admin: "var(--gold-deep)", planner: "var(--foreground)", couple: "var(--muted)",
  vendor: "var(--muted)", team_member: "var(--muted)",
};

export default function AccountsPage() {
  const dreamDayDialog = useDreamDayDialog();
  const router = useRouter();
  const { t } = useLang();
  const ta = t.adminAccounts;
  const ROLE_LABELS = ta.roleLabels as Record<string, string>;
  const VENDOR_TYPE_LABELS = ta.vendorTypeLabels as Record<string, string>;
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [role, setRole] = useState("");
  const [editId, setEditId] = useState<string | null>(null);
  const [editEmail, setEditEmail] = useState("");
  const [editVendorTypeId, setEditVendorTypeId] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Record<string, string>>({});
  // Track pending premium changes: userId -> new value
  const [pendingPremium, setPendingPremium] = useState<Record<string, boolean>>({});
  const [notesOpenId, setNotesOpenId] = useState<string | null>(null);
  const [impersonating, setImpersonating] = useState<string | null>(null);

  // CSV import state
  const [showImport, setShowImport] = useState(false);
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [sendInvite, setSendInvite] = useState(true);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<{ total: number; created: number; skipped: number; errors: string[] } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (role) params.set("role", role);
    const res = await fetch(`/api/admin/accounts?${params}`);
    const data = await res.json();
    setUsers(data.users ?? []);
    setLoading(false);
  }, [q, role]);

  useEffect(() => {
    const t = setTimeout(load, 300);
    return () => clearTimeout(t);
  }, [load]);

  function setMsg(id: string, msg: string) {
    setFeedback(f => ({ ...f, [id]: msg }));
    setTimeout(() => setFeedback(f => { const n = { ...f }; delete n[id]; return n; }), 3000);
  }

  async function handleDelete(u: User) {
    if (!await dreamDayDialog(ta.deleteConfirm.replace("{name}", u.name).replace("{email}", u.email))) return;
    setSaving(u.id);
    const res = await fetch(`/api/admin/accounts/${u.id}`, { method: "DELETE" });
    if (res.ok) {
      setUsers(us => us.filter(x => x.id !== u.id));
    } else {
      const d = await res.json();
      setMsg(u.id, d.error ?? ta.deleteError);
    }
    setSaving(null);
  }

  async function handleResetPassword(u: User) {
    if (!await dreamDayDialog(ta.resetConfirm.replace("{email}", u.email))) return;
    setSaving(u.id);
    const res = await fetch(`/api/admin/accounts/${u.id}/reset-password`, { method: "POST" });
    setMsg(u.id, res.ok ? ta.emailSentMsg : ta.emailSendError);
    setSaving(null);
  }

  async function handleSaveEmail(u: User) {
    if (!editEmail || editEmail === u.email) { setEditId(null); return; }
    setSaving(u.id);
    const res = await fetch(`/api/admin/accounts/${u.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: editEmail }),
    });
    const d = await res.json();
    if (res.ok) {
      setUsers(us => us.map(x => x.id === u.id ? { ...x, email: editEmail } : x));
      setMsg(u.id, ta.emailUpdated);
    } else {
      setMsg(u.id, d.error ?? ta.saveError);
    }
    setEditId(null);
    setSaving(null);
  }

  async function handleSaveVendorType(u: User, vendorType: string) {
    setSaving(u.id);
    const res = await fetch(`/api/admin/accounts/${u.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ vendorType }),
    });
    if (res.ok) {
      setUsers(us => us.map(x => x.id === u.id ? { ...x, vendorType } : x));
      setMsg(u.id, ta.vendorTypeUpdated);
    } else {
      const d = await res.json();
      setMsg(u.id, d.error ?? ta.saveError);
    }
    setEditVendorTypeId(null);
    setSaving(null);
  }

  async function handleSavePremium(u: User) {
    const newVal = pendingPremium[u.id];
    setSaving(u.id);
    const res = await fetch(`/api/admin/accounts/${u.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPremium: newVal }),
    });
    if (res.ok) {
      setUsers(us => us.map(x => x.id === u.id ? { ...x, isPremium: newVal } : x));
      setPendingPremium(p => { const n = { ...p }; delete n[u.id]; return n; });
      setMsg(u.id, newVal ? ta.premiumGranted : ta.premiumRemoved);
    } else {
      const d = await res.json();
      setMsg(u.id, d.error ?? ta.saveError);
    }
    setSaving(null);
  }

  async function handleImpersonate(u: User) {
    if (!await dreamDayDialog(`Meekijken als ${u.name} (${u.email})?`)) return;
    setImpersonating(u.id);
    const res = await fetch("/api/admin/impersonate/start", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: u.id }),
    });
    if (res.ok) {
      router.push("/dashboard");
      router.refresh();
    } else {
      const d = await res.json();
      setMsg(u.id, d.error ?? ta.saveError);
      setImpersonating(null);
    }
  }

  async function handleImport() {
    if (!csvFile) return;
    setImporting(true);
    setImportResult(null);
    const fd = new FormData();
    fd.append("file", csvFile);
    fd.append("sendInvite", String(sendInvite));
    const res = await fetch("/api/admin/accounts/import", { method: "POST", body: fd });
    const data = await res.json();
    setImportResult(data);
    setImporting(false);
    if (res.ok) load();
  }

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="ddp-display" style={{ letterSpacing: "-0.01em", color: "var(--foreground)" }}>{ta.title}</h1>
          <p className="text-sm mt-0.5" style={{ color: "var(--muted)" }}>{ta.subtitleCount.replace("{n}", String(users.length))}</p>
        </div>
        <button
          onClick={() => setShowImport(s => !s)}
          className="ddp-btn-secondary flex items-center gap-2"
        >
          <Upload className="w-4 h-4" /> {ta.csvImportBtn}
          <ChevronDown className="w-3 h-3" style={{ transform: showImport ? "rotate(180deg)" : undefined, transition: "transform .2s" }} />
        </button>
      </div>

      {/* CSV import panel */}
      {showImport && (
        <div className="ddp-card mb-6 space-y-4">
          <h2 className="font-semibold">{ta.importPanelTitle}</h2>
          <p className="text-sm" style={{ color: "var(--muted)" }}>
            {ta.columnsLabel} <code className="text-xs px-1 py-0.5 rounded" style={{ background: "var(--accent)" }}>name, email, role, vendorType, city, phone, website</code><br />
            <span className="text-xs">{ta.columnsNote}</span>
          </p>
          <div className="flex items-center gap-3">
            <input
              ref={fileRef}
              type="file"
              accept=".csv,text/csv"
              onChange={e => setCsvFile(e.target.files?.[0] ?? null)}
              className="text-sm"
            />
          </div>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input type="checkbox" checked={sendInvite} onChange={e => setSendInvite(e.target.checked)} className="w-4 h-4" />
            {ta.sendInviteLabel}
          </label>
          {importResult && (
            <div className="text-sm p-3 rounded-lg space-y-1" style={{ background: "var(--accent)" }}>
              <p>
                <strong>{importResult.created}</strong> {ta.importSummary.split("{created}")[1]?.split("{skipped}")[0]}
                <strong>{importResult.skipped}</strong> {ta.importSummary.split("{skipped}")[1]?.replace("{total}", String(importResult.total))}
              </p>
              {importResult.errors.length > 0 && (
                <details>
                  <summary className="cursor-pointer text-xs" style={{ color: "var(--danger)" }}>{ta.errorsCount.replace("{n}", String(importResult.errors.length))}</summary>
                  <ul className="mt-1 space-y-0.5">
                    {importResult.errors.map((e, i) => <li key={i} className="text-xs" style={{ color: "var(--danger)" }}>{e}</li>)}
                  </ul>
                </details>
              )}
            </div>
          )}
          <button
            onClick={handleImport}
            disabled={!csvFile || importing}
            className="ddp-btn-primary"
          >
            {importing ? ta.importingBtn : ta.importBtn}
          </button>
        </div>
      )}

      {/* Filters */}
      <div className="flex gap-3 mb-4">
        <div className="ddp-search flex-1">
          <Search />
          <input
            value={q}
            onChange={e => setQ(e.target.value)}
            placeholder={ta.searchPlaceholder}
          />
        </div>
        <select
          value={role}
          onChange={e => setRole(e.target.value)}
          className="ddp-input"
          style={{ width: "180px" }}
        >
          <option value="">{ta.allRoles}</option>
          {Object.entries(ROLE_LABELS).map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div style={{ border: "1px solid var(--border)", borderRadius: "var(--radius-md)", overflowX: "auto" }}>
        <table className="w-full text-sm" style={{ minWidth: "720px" }}>
          <thead>
            <tr style={{ borderBottom: "1px solid var(--border)", background: "var(--background)" }}>
              {[ta.tableHeaders.name, ta.tableHeaders.email, ta.tableHeaders.role, ta.tableHeaders.premium, ta.tableHeaders.created, ta.tableHeaders.actions].map(h => (
                <th key={h} className="text-xs font-semibold text-left px-4 py-3" style={{ color: "var(--muted)" }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 8 }).map((_, i) => (
                <tr key={i} style={{ borderBottom: "1px solid var(--border)" }}>
                  {Array.from({ length: 6 }).map((_, j) => (
                    <td key={j} className="px-4 py-3">
                      <div className="h-4 rounded" style={{ width: `${60 + j * 10}%`, background: "var(--border)", animation: "skeleton-shimmer 1.5s infinite" }} />
                    </td>
                  ))}
                </tr>
              ))
            ) : users.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-sm" style={{ color: "var(--muted)" }}>{ta.noAccountsFound}</td></tr>
            ) : users.map(u => (
              <React.Fragment key={u.id}>
              <tr style={{ borderBottom: "1px solid var(--border)" }}>
                <td className="px-4 py-3 font-medium">{u.name}</td>
                <td className="px-4 py-3" style={{ color: "var(--muted)", maxWidth: "220px" }}>
                  {editId === u.id ? (
                    <div className="flex items-center gap-1">
                      <input
                        value={editEmail}
                        onChange={e => setEditEmail(e.target.value)}
                        className="ddp-input py-1 text-xs flex-1"
                        autoFocus
                        onKeyDown={e => { if (e.key === "Enter") handleSaveEmail(u); if (e.key === "Escape") setEditId(null); }}
                      />
                      <button onClick={() => handleSaveEmail(u)} className="p-1 rounded hover:opacity-70" style={{ color: "var(--success)" }}><Check className="w-3.5 h-3.5" /></button>
                      <button onClick={() => setEditId(null)} className="p-1 rounded hover:opacity-70" style={{ color: "var(--muted)" }}><X className="w-3.5 h-3.5" /></button>
                    </div>
                  ) : (
                    <span className="truncate block">{u.email}</span>
                  )}
                  {feedback[u.id] && <span className="text-xs block mt-0.5" style={{ color: feedback[u.id].startsWith("✓") ? "var(--success)" : "var(--danger)" }}>{feedback[u.id]}</span>}
                </td>
                <td className="px-4 py-3">
                  <span style={{ fontSize: "var(--text-xs)", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", color: ROLE_COLOR[u.role] ?? "var(--muted)" }}>
                    {ROLE_LABELS[u.role] ?? u.role}
                  </span>
                  {u.role === "vendor" && (
                    editVendorTypeId === u.id ? (
                      <select
                        autoFocus
                        defaultValue={u.vendorType ?? ""}
                        onChange={e => handleSaveVendorType(u, e.target.value)}
                        onBlur={() => setEditVendorTypeId(null)}
                        className="ddp-input py-0.5 text-xs"
                        style={{ display: "inline-block", width: "auto", marginLeft: "var(--space-3)" }}
                      >
                        <option value="">{ta.choosePlaceholder}</option>
                        {Object.entries(VENDOR_TYPE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                      </select>
                    ) : (
                      <button
                        onClick={() => setEditVendorTypeId(u.id)}
                        className="capitalize"
                        style={{ fontSize: "var(--text-xs)", color: "var(--muted-light)", marginLeft: "var(--space-3)", background: "none", border: "none", cursor: "pointer", textDecoration: "underline dotted" }}
                        title={ta.changeVendorTypeTooltip}
                      >
                        {u.vendorType ? (VENDOR_TYPE_LABELS[u.vendorType] ?? u.vendorType) : ta.setTypeLabel}
                      </button>
                    )
                  )}
                </td>
                <td className="px-4 py-3">
                  {(() => {
                    const current = pendingPremium[u.id] ?? u.isPremium;
                    const isDirty = u.id in pendingPremium;

                    let stripeLine: string | null = null;
                    let stripeAttention = false;
                    if (u.stripePaymentFailedAt) {
                      stripeLine = ta.stripePaymentFailed.replace("{date}", new Date(u.stripePaymentFailedAt).toLocaleDateString("nl-NL"));
                      stripeAttention = true;
                    } else if (u.stripeSubscriptionId && u.stripeCancelAtPeriodEnd) {
                      stripeLine = ta.stripeCancelled.replace("{date}", u.stripeCurrentPeriodEnd ? new Date(u.stripeCurrentPeriodEnd).toLocaleDateString("nl-NL") : "?");
                      stripeAttention = true;
                    } else if (u.stripeSubscriptionId && u.stripeCurrentPeriodEnd) {
                      stripeLine = ta.stripeActiveUntil.replace("{date}", new Date(u.stripeCurrentPeriodEnd).toLocaleDateString("nl-NL"));
                    } else if (u.isPremium && !u.stripeSubscriptionId) {
                      stripeLine = ta.stripeManual;
                    }

                    return (
                      <div>
                        <div className="flex items-center gap-2">
                          <label className="relative inline-flex items-center cursor-pointer">
                            <input
                              type="checkbox"
                              className="sr-only"
                              checked={current}
                              onChange={e => setPendingPremium(p => ({ ...p, [u.id]: e.target.checked }))}
                            />
                            <div
                              className="w-9 h-5 rounded-full transition-colors"
                              style={{ background: current ? "var(--primary)" : "var(--border)" }}
                            />
                            <div
                              className="absolute w-4 h-4 bg-white rounded-full shadow transition-transform"
                              style={{ left: "2px", top: "2px", transform: current ? "translateX(16px)" : "translateX(0)" }}
                            />
                          </label>
                          {current && !isDirty && <Star className="w-3.5 h-3.5" style={{ color: "var(--primary)" }} />}
                          {isDirty && (
                            <button
                              onClick={() => handleSavePremium(u)}
                              disabled={saving === u.id}
                              title={ta.saveTooltip}
                              className="flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs font-semibold transition-opacity"
                              style={{ background: "var(--primary)", color: "white", opacity: saving === u.id ? 0.6 : 1 }}
                            >
                              <Save className="w-3 h-3" />
                              <Check className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                        {stripeLine && (
                          <div
                            className="text-xs mt-1"
                            style={{ color: stripeAttention ? "var(--gold-deep)" : "var(--muted-light)", fontWeight: stripeAttention ? 600 : 400 }}
                          >
                            {stripeLine}
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </td>
                <td className="px-4 py-3 text-xs" style={{ color: "var(--muted)" }}>
                  {new Date(u.createdAt).toLocaleDateString("nl-NL")}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-1">
                    {u.role !== "admin" && (
                      <button
                        onClick={() => handleImpersonate(u)}
                        disabled={impersonating === u.id}
                        title="Bekijk als deze gebruiker"
                        className="p-1.5 rounded-lg hover:opacity-70 transition-opacity"
                        style={{ color: "var(--gold-deep)" }}
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      onClick={() => setNotesOpenId(notesOpenId === u.id ? null : u.id)}
                      title="Interne notities"
                      className="p-1.5 rounded-lg hover:opacity-70 transition-opacity"
                      style={{ color: notesOpenId === u.id ? "var(--foreground)" : "var(--muted)" }}
                    >
                      <MessageSquare className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => { setEditId(u.id); setEditEmail(u.email); }}
                      title={ta.editEmailTooltip}
                      className="p-1.5 rounded-lg hover:opacity-70 transition-opacity"
                      style={{ color: "var(--muted)" }}
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleResetPassword(u)}
                      disabled={saving === u.id}
                      title={ta.resetPasswordTooltip}
                      className="p-1.5 rounded-lg hover:opacity-70 transition-opacity"
                      style={{ color: "var(--primary)" }}
                    >
                      <Mail className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(u)}
                      disabled={saving === u.id}
                      title={ta.deleteAccountTooltip}
                      className="p-1.5 rounded-lg hover:opacity-70 transition-opacity"
                      style={{ color: "var(--danger)" }}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
              {notesOpenId === u.id && (
                <tr style={{ borderBottom: "1px solid var(--border)" }}>
                  <td colSpan={6} className="px-4 py-3">
                    <AdminNotes targetType="user" targetId={u.id} />
                  </td>
                </tr>
              )}
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
