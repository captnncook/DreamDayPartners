"use client";

import { useUndoRemoval } from "@/components/UndoRemoval";

import RollingValue from "@/components/RollingValue";

import { useDreamDayDialog } from "@/components/DreamDayDialogs";
import { useState, useEffect, useCallback } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { X, Pencil, Paperclip } from "lucide-react";
import { SkeletonCard, SkeletonBlock } from "@/components/Skeleton";
import UploadZone, { useFileUpload, uploadForm } from "@/components/UploadZone";
import { useLang } from "@/components/LangProvider";

type BudgetItem = {
  id: string;
  category: string;
  description: string;
  estimated: number;
  actual: number;
  payStatus: string;
  vendor?: { name: string } | null;
  invoiceUrl?: string | null;
};

type Budget = {
  totalAmount: number | null;
  currency: string;
  items: BudgetItem[];
};

const emptyItem = { category: "", description: "", estimated: "", actual: "", payStatus: "pending", invoiceUrl: "", invoiceDocumentId: "" };

// Older budget posts can contain an estimate only. Count that amount until
// the couple or the vendor records an actual amount for the same post.
function itemAmount(item: BudgetItem) {
  return item.actual || item.estimated;
}

function euro(n: number) {
  return new Intl.NumberFormat("nl-NL", { style: "currency", currency: "EUR" }).format(n);
}

// Indicatieve verdeling van een gemiddeld Nederlands bruiloftsbudget
// (circa €20.000 totaal) over de meest voorkomende categorieën — geen harde
// data, maar genoeg houvast om te zien of je zelf duidelijk boven of onder
// het gebruikelijke uitgeeft aan een categorie, zodat je bewust kunt kiezen:
// budget bijstellen, of verwachtingen bijstellen.
const AVERAGE_TOTAL_BUDGET = 20000;
const CATEGORY_BENCHMARKS: { match: string[]; pct: number }[] = [
  { match: ["locatie", "trouwlocatie", "venue", "zaal"], pct: 0.28 },
  { match: ["catering", "eten", "drinken", "diner", "buffet"], pct: 0.22 },
  { match: ["fotografie", "fotograaf", "foto"], pct: 0.08 },
  { match: ["videografie", "videograaf", "video"], pct: 0.05 },
  { match: ["bloemen", "bloemist", "decoratie", "styling"], pct: 0.08 },
  { match: ["dj", "band", "muziek", "entertainment"], pct: 0.06 },
  { match: ["bruidsmode", "kleding", "jurk", "pak", "herenmode"], pct: 0.08 },
  { match: ["trouwring", "juwelier", "ring"], pct: 0.04 },
  { match: ["vervoer", "auto", "trouwauto"], pct: 0.02 },
  { match: ["uitnodiging", "drukwerk", "papeterie"], pct: 0.02 },
  { match: ["visagie", "haarstyling", "haar", "make-up", "makeup"], pct: 0.03 },
  { match: ["taart", "bakker"], pct: 0.02 },
];

function categoryBenchmark(category: string): number | null {
  const c = category.trim().toLowerCase();
  if (!c) return null;
  const hit = CATEGORY_BENCHMARKS.find((b) => b.match.some((m) => c.includes(m)));
  return hit ? Math.round(hit.pct * AVERAGE_TOTAL_BUDGET) : null;
}

export default function BudgetPage() {
  const dreamDayDialog = useDreamDayDialog();
  const { id } = useParams<{ id: string }>();
  const { t } = useLang();
  const tb = t.budget;
  const PAY_LABELS: Record<string, string> = {
    pending: tb.payStatus.pending, deposit_paid: tb.payStatus.deposit_paid, paid: tb.payStatus.paid,
  };
  const PAY_META: Record<string, { label: string; color: string; weight: number }> = {
    pending:      { label: tb.payStatus.pending,      color: "var(--gold-deep)",   weight: 700 },
    deposit_paid: { label: tb.payStatus.deposit_paid, color: "var(--muted)",       weight: 600 },
    paid:         { label: tb.payStatus.paid,         color: "var(--muted-light)", weight: 400 },
  };
  const [budget, setBudget] = useState<Budget | null>(null);
  const [canManage, setCanManage] = useState(false);
  const [vendorBookingId, setVendorBookingId] = useState<string>();
  const [invoiceOptions, setInvoiceOptions] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editTotal, setEditTotal] = useState(false);
  const [newTotal, setNewTotal] = useState("");
  const [form, setForm] = useState(emptyItem);
  const [editing, setEditing] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const invoiceUpload = useFileUpload();
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const endpoint = `/api/weddings/${id}/budget`;

  const load = useCallback(async () => {
    try {
      const response = await fetch(endpoint);
      if (!response.ok) throw new Error();
      const data = await response.json();
      setBudget(data.budget);
      setCanManage(data.canManage);
      setVendorBookingId(data.vendorBookingId);
    } catch {
      setBudget(null);
    } finally {
      setLoading(false);
    }
  }, [endpoint]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    if (!showForm) return;
    fetch(`/api/weddings/${id}/files`).then(response => response.ok ? response.json() : null)
      .then(data => setInvoiceOptions((data?.documents ?? []).filter((doc: { category: string; visibility: string; vendorBookingId?: string }) =>
        doc.category === "factuur" && ["team", "vendor"].includes(doc.visibility) &&
        (canManage || doc.vendorBookingId === vendorBookingId)
      ))).catch(() => setInvoiceOptions([]));
  }, [id, showForm, canManage, vendorBookingId]);

  function openForm(item?: BudgetItem) {
    setEditing(item?.id ?? null);
    setFile(null);
    setError("");
    const attachment = item?.invoiceUrl?.match(/^\/api\/weddings\/[^/]+\/files\/([^?]+)/)?.[1];
    setForm(item ? {
      category: item.category,
      description: item.description,
      estimated: String(item.estimated),
      actual: String(item.actual),
      payStatus: item.payStatus,
      invoiceUrl: attachment ? "" : item.invoiceUrl ?? "",
      invoiceDocumentId: attachment ?? "",
    } : emptyItem);
    setShowForm(true);
  }

  const removal = useUndoRemoval("budget", async (itemId: string) => {
    const response = await fetch(`${endpoint}/${itemId}`, { method: "DELETE" }).catch(() => null);
    if (response?.ok) await load();
    else void dreamDayDialog("De budgetpost kon niet worden verwijderd.", false);
  });

  async function deleteItem(itemId: string) {
    if (!await dreamDayDialog(tb.confirmDelete)) return;
    removal.remove(itemId, budget?.items.find(item => item.id === itemId)?.description || "Budgetpost", itemId);

  }

  async function cyclePayStatus(item: BudgetItem) {
    const next = item.payStatus === "pending" ? "deposit_paid" : item.payStatus === "deposit_paid" ? "paid" : "pending";
    const response = await fetch(`${endpoint}/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ payStatus: next }),
    }).catch(() => null);
    if (response?.ok) await load();
    else void dreamDayDialog("De betaalstatus kon niet worden opgeslagen.", false);
  }

  async function handleUpdateTotal(event: React.FormEvent) {
    event.preventDefault();
    const response = await fetch(endpoint, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ totalAmount: Number(newTotal) }),
    }).catch(() => null);
    if (response?.ok) {
      setEditTotal(false);
      void load();
    } else {
      void dreamDayDialog("Het totaalbudget kon niet worden opgeslagen.", false);
    }
  }

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      let invoiceDocumentId = form.invoiceDocumentId;
      if (file) {
        const uploaded = await invoiceUpload.run([file], async (item, onProgress) => {
          const body = new FormData();
          body.set("file", item);
          body.set("category", "factuur");
          if (vendorBookingId) body.set("vendorBookingId", vendorBookingId);
          const data = await uploadForm<{ document: { id: string; name: string } }>(`/api/weddings/${id}/files`, body, onProgress);
          return data.document;
        }, ([document]) => {
          invoiceDocumentId = document.id;
          setInvoiceOptions(current => [...current, document]);
          setForm(current => ({ ...current, invoiceDocumentId, invoiceUrl: "" }));
          setFile(null);
        });
        if (!uploaded) throw new Error("De factuur kon niet worden geüpload.");
      }

      const response = await fetch(editing ? `${endpoint}/${editing}` : endpoint, {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: form.category,
          description: form.description,
          estimated: canManage ? Number(form.estimated) : undefined,
          actual: Number(form.actual),
          payStatus: canManage ? form.payStatus : undefined,
          invoiceUrl: invoiceDocumentId ? undefined : form.invoiceUrl || null,
          invoiceDocumentId: invoiceDocumentId || undefined,
        }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.error ?? "De budgetpost kon niet worden opgeslagen.");
      }
      setShowForm(false);
      setEditing(null);
      await load();
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "De budgetpost kon niet worden opgeslagen.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <div className="ddp-workspace px-4 py-6 md:p-8 max-w-5xl mx-auto"><div className="grid grid-cols-4 gap-4 mb-6">{Array.from({length:4}).map((_,i)=><SkeletonCard key={i} rows={3}/>)}</div><div className="space-y-3">{Array.from({length:4}).map((_,i)=><SkeletonBlock key={i} style={{height:"3rem"}}/>)}</div></div>;
  if (!budget) return <div className="p-8">{tb.notFound}</div>;

  const visibleItems = budget.items.filter(item => !removal.hidden.has(item.id));
  const totalEstimated = visibleItems.reduce((s, i) => s + i.estimated, 0);
  const totalActual = visibleItems.reduce((s, i) => s + itemAmount(i), 0);
  const totalBudget = budget.totalAmount ?? 0;
  const remaining = totalBudget - totalActual;
  const pct = totalBudget > 0 ? Math.round((totalActual / totalBudget) * 100) : 0;

  const byCategory = visibleItems.reduce<Record<string, BudgetItem[]>>((acc, item) => {
    acc[item.category] = [...(acc[item.category] ?? []), item];
    return acc;
  }, {});

  const categoryTotals = Object.entries(byCategory).map(([cat, items]) => ({
    cat,
    actual: items.reduce((s, i) => s + itemAmount(i), 0),
    estimated: items.reduce((s, i) => s + i.estimated, 0),
  })).sort((a, b) => b.actual - a.actual);
  const maxCategoryActual = Math.max(...categoryTotals.map(c => c.actual), 1);
  const estimatedOverBudget = totalBudget > 0 && totalEstimated > totalBudget;

  return (
    <div className="ddp-workspace px-4 py-6 md:p-8 max-w-5xl mx-auto">
      <div className="mb-6">
        <Link href={`/weddings/${id}`} className="text-sm" style={{ color: "var(--gold-deep)", fontWeight: 600 }}>{tb.back}</Link>
        <div className="flex items-center justify-between mt-4 flex-wrap gap-3">
          <h1 className="ddp-display" style={{ letterSpacing: "-0.01em", color: "var(--foreground)" }}>{tb.title}</h1>
          <button onClick={() => { if (showForm) setShowForm(false); else openForm(); }} className="ddp-btn-primary">
            {showForm ? tb.cancel : tb.addItemBtn}
          </button>
        </div>
      </div>

      {/* Budgetoverzicht met inline cijfers */}
      {canManage && <div className="dash-hero mb-6" style={{ padding: "1.5rem 1.75rem" }}>
        <div className="grid gap-5 sm:grid-cols-3">
          <div>
            <div style={{ fontSize: "var(--text-xs)", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: "var(--gold-deep)" }}>{tb.totalBudgetLabel}</div>
            {editTotal ? (
              <form onSubmit={handleUpdateTotal} className="flex flex-wrap gap-2 mt-2">
                <input type="number" min="0" step="0.01" required aria-label={tb.totalBudgetLabel} value={newTotal} onChange={(e) => setNewTotal(e.target.value)} autoFocus
                  className="flex-1 rounded-lg px-3 py-1.5 text-sm" style={{ border: "none", minWidth: "120px" }} />
                <button type="submit" className="ddp-btn-gold" style={{ background: "var(--gold)", color: "var(--ink)", fontWeight: 700, fontSize: "var(--text-sm)", padding: "0.35rem 0.875rem", borderRadius: "var(--radius-full)", border: "none", cursor: "pointer" }}>{tb.save}</button>
                <button type="button" onClick={() => setEditTotal(false)} style={{ background: "none", border: "none", color: "var(--ink-muted)", cursor: "pointer", display: "flex", alignItems: "center" }}><X className="w-4 h-4" /></button>
              </form>
            ) : (
              <div className="flex flex-wrap items-baseline gap-2">
                <span className="ddp-display ddp-changing-number" style={{ fontSize: "clamp(1.25rem, 3vw, 2rem)", fontWeight: 700, letterSpacing: "-0.01em", color: "var(--ink-text)" }}><RollingValue text={euro(totalBudget)} /></span>
                <button onClick={() => { setNewTotal(String(totalBudget)); setEditTotal(true); }}
                  style={{ background: "none", border: "none", cursor: "pointer", fontSize: "var(--text-sm)", color: "var(--gold-deep)", fontWeight: 600, padding: 0 }}>{tb.change}</button>
              </div>
            )}
          </div>
          {[
              { value: euro(totalActual), label: tb.spent },
              { value: euro(Math.abs(remaining)), label: remaining < 0 ? tb.overBudget : tb.remaining, warn: remaining < 0 },
            ].map((s) => (
              <div key={s.label} className="flex flex-col-reverse justify-end gap-1 min-w-0">
                <div className="ddp-display ddp-changing-number" style={{ fontSize: "clamp(1.25rem, 3vw, 2rem)", fontWeight: 700, color: s.warn ? "var(--gold-deep)" : "var(--ink-text)" }}><RollingValue text={s.value} /></div>
                <div style={{ fontSize: "var(--text-2xs)", color: "var(--ink-muted)", textTransform: "uppercase", letterSpacing: "0.07em", marginTop: "1px" }}>{s.label}</div>
              </div>
            ))}
        </div>
        <div style={{ height: "3px", borderRadius: "999px", background: "var(--ink-line)", overflow: "hidden", marginTop: "1.125rem" }}>
          <div className="ddp-meter-fill" style={{ height: "100%", width: `${Math.min(100, pct)}%`, background: "var(--gold)" }} />
        </div>
        <div className="text-xs mt-1.5" style={{ color: "var(--ink-muted)" }}>{tb.usedPct.replace("{n}", String(pct)).replace("{m}", euro(totalEstimated))}</div>
        {estimatedOverBudget && (
          <div className="text-xs mt-1.5" style={{ color: "var(--gold-deep)", fontWeight: 700 }}>
            {tb.overEstimateWarning.replace("{n}", euro(totalEstimated)).replace("{m}", euro(totalBudget))}
          </div>
        )}
      </div>}

      {canManage && categoryTotals.length > 0 && (
        <section className="mb-8">
          <h3 className="dash-section-title mb-2">{tb.costPerCategory}</h3>
          <p className="text-xs mb-3" style={{ color: "var(--muted)" }}>
            {tb.categoryCompareIntro.replace("{n}", euro(AVERAGE_TOTAL_BUDGET))}
          </p>
          <div className="pt-3 space-y-2.5" style={{ borderTop: "1px solid var(--border)" }}>
            {categoryTotals.map(({ cat, actual, estimated }) => {
              const compareAmount = actual > 0 ? actual : estimated;
              const benchmark = categoryBenchmark(cat);
              const overBenchmark = benchmark !== null && compareAmount > benchmark * 1.15;
              return (
              <div key={cat}>
                <div className="flex justify-between text-xs mb-1">
                  <span style={{ color: "var(--foreground)", fontWeight: 500 }}>{cat}</span>
                  <span style={{ color: overBenchmark ? "var(--gold-deep)" : "var(--muted)", fontWeight: overBenchmark ? 700 : 400 }}>
                    {euro(actual)}
                    {benchmark !== null && <span style={{ color: "var(--muted-light)", fontWeight: 400 }}> · {tb.average.replace("{n}", euro(benchmark))}</span>}
                  </span>
                </div>
                <div style={{ height: "3px", borderRadius: "999px", background: "var(--border)", overflow: "hidden" }}>
                  <div style={{ height: "100%", background: "var(--ink)", width: `${Math.round((actual / maxCategoryActual) * 100)}%`, transition: "width 0.5s ease" }} />
                </div>
              </div>
              );
            })}
          </div>
        </section>
      )}

      {showForm && (
        <form onSubmit={handleSave} className="ddp-card mb-6 space-y-4">
          <h3 className="dash-section-title">{editing ? "Budgetpost bewerken" : tb.formTitle}</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="grid gap-1 text-sm">{tb.categoryLabel}
              <input required maxLength={100} className="ddp-input" value={form.category}
                onChange={event => setForm(previous => ({ ...previous, category: event.target.value }))} />
            </label>
            <label className="grid gap-1 text-sm">{tb.descriptionLabel}
              <input required maxLength={400} className="ddp-input" value={form.description}
                onChange={event => setForm(previous => ({ ...previous, description: event.target.value }))} />
            </label>
            {canManage && (
              <label className="grid gap-1 text-sm">{tb.estimatedLabel}
                <input type="number" min="0" step="0.01" className="ddp-input" value={form.estimated}
                  onChange={event => setForm(previous => ({ ...previous, estimated: event.target.value }))} />
              </label>
            )}
            <label className="grid gap-1 text-sm">{canManage ? tb.actualLabel : "Factuurbedrag inclusief btw"}
              <input type="number" min="0" step="0.01" required={!canManage} className="ddp-input" value={form.actual}
                onChange={event => setForm(previous => ({ ...previous, actual: event.target.value }))} />
            </label>
            {canManage && (
              <label className="grid gap-1 text-sm">{tb.payStatusLabel}
                <select value={form.payStatus} className="ddp-select" onChange={event => setForm(previous => ({ ...previous, payStatus: event.target.value }))}>
                  {Object.entries(PAY_LABELS).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
                </select>
              </label>
            )}
            <UploadZone accept=".pdf,.doc,.docx,.odt" label="Factuur kiezen" disabled={saving} multiple={false}
              selection={file ? [file] : []} onFiles={([file]) => { invoiceUpload.reset(); setFile(file); }} state={invoiceUpload.state} />
            {(invoiceOptions.length > 0 || form.invoiceDocumentId) && (
              <label className="grid gap-1 text-sm">Bestaande factuur koppelen
                <select className="ddp-select" value={form.invoiceDocumentId}
                  onChange={event => setForm(previous => ({ ...previous, invoiceDocumentId: event.target.value, invoiceUrl: "" }))}>
                  <option value="">Geen gekoppeld bestand</option>
                  {form.invoiceDocumentId && !invoiceOptions.some(option => option.id === form.invoiceDocumentId) && (
                    <option value={form.invoiceDocumentId}>Gekoppelde factuur</option>
                  )}
                  {invoiceOptions.map(option => <option key={option.id} value={option.id}>{option.name}</option>)}
                </select>
              </label>
            )}
            {!form.invoiceDocumentId && (
              <label className="grid gap-1 text-sm">Link naar factuur
                <input type="url" className="ddp-input" value={form.invoiceUrl} onChange={event => setForm(previous => ({ ...previous, invoiceUrl: event.target.value }))} />
              </label>
            )}
          </div>
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          <button type="submit" disabled={saving} className="ddp-btn-primary">
            {saving ? tb.saving : editing ? tb.save : tb.addItemSubmit}
          </button>
        </form>
      )}

      {Object.entries(byCategory).map(([category, items]) => {
        const catEstimated = items.reduce((s, i) => s + i.estimated, 0);
        const catActual = items.reduce((s, i) => s + itemAmount(i), 0);
        return (
          <div key={category} className="mb-6">
            <div className="flex items-center justify-between mb-1">
              <h3 className="dash-section-title">{category}</h3>
              <span className="text-xs" style={{ color: "var(--muted)" }}>{euro(catActual)}{canManage && ` / ${euro(catEstimated)}`}</span>
            </div>
            <div className="ddp-scroll-fade ddp-scroll-fade--surface" style={{ borderTop: "1px solid var(--border)" }}>
            <div style={{ overflowX: "auto" }}>
              <table className="w-full" style={{ minWidth: canManage ? "560px" : "390px" }}>
                <tbody>
                  {items.map((item) => (
                    <tr key={item.id} style={{ borderBottom: "1px solid var(--border)" }}>
                      <td className="px-2 py-3 text-sm"><button type="button" className="text-left hover:underline" onClick={() => openForm(item)}>{item.description}</button></td>
                      <td className="px-2 py-3 text-xs ddp-display" style={{ color: "var(--muted)", fontWeight: 700 }}>{item.vendor?.name}</td>
                      {canManage && <td className="px-2 py-3 text-sm text-right" style={{ color: "var(--muted)" }}>{euro(item.estimated)}</td>}
                      <td className="px-2 py-3 text-sm text-right font-medium">{euro(itemAmount(item))}</td>
                      <td className="px-2 py-3 text-right">
                        {(() => {
                          const meta = PAY_META[item.payStatus] ?? PAY_META.pending;
                          return (
                            <button
                              disabled={!canManage}
                              onClick={() => cyclePayStatus(item)}
                              title={tb.changeStatusTooltip}
                              style={{ background: "none", border: "none", cursor: canManage ? "pointer" : "default", padding: 0, fontSize: "var(--text-xs)", fontWeight: meta.weight, textTransform: "uppercase", letterSpacing: "0.05em", color: meta.color, whiteSpace: "nowrap" }}
                            >
                              {PAY_LABELS[item.payStatus]}
                            </button>
                          );
                        })()}
                      </td>
                      <td className="px-2 py-3">
                        {item.invoiceUrl ? (
                          <a href={item.invoiceUrl} target="_blank" rel="noopener noreferrer" title={tb.viewInvoiceTooltip} style={{ color: "var(--gold-deep)", display: "flex" }}>
                            <Paperclip className="w-3.5 h-3.5" />
                          </a>
                        ) : null}
                      </td>
                      <td className="px-2 py-3">
                        <button type="button" className="ddp-icon-button" onClick={() => openForm(item)} aria-label={`Budgetpost bewerken: ${item.description}`}><Pencil size={15} /></button>
                      </td>
                      <td className="px-2 py-3">
                        <button aria-label={`Budgetpost verwijderen: ${item.description}`} onClick={() => deleteItem(item.id)} className="text-xs hover:opacity-70" style={{ color: "var(--muted)", background: "none", border: "none", cursor: "pointer", display: "flex" }}><X className="w-3.5 h-3.5" /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </div>
          </div>
        );
      })}

      {budget.items.length === 0 && (
        <p className="text-sm text-center py-12" style={{ color: "var(--muted)" }}>
          {tb.noItemsAdd}
        </p>
      )}
    </div>
  );
}
