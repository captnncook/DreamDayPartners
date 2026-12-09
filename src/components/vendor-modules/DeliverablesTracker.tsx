"use client";
import { useEffect, useId, useState } from "react";
import type { DeliverableConfig } from "@/lib/vendorTypeConfigs";
import { useUndoRemoval } from "@/components/UndoRemoval";
import DatePicker from "@/components/DatePicker";

interface Deliverable {
  id: string;
  key: string;
  label: string;
  status: string;
  dueDate?: string | null;
  approvalRequired: boolean;
  notes?: string | null;
  fileUrl?: string | null;
}

interface Props {
  weddingId: string;
  wvId: string;
  isCouple: boolean;
  configs: DeliverableConfig[];
  isPlanner: boolean;
  isVendor: boolean;
}

const STATUS_LABELS: Record<string, string> = {
  pending: "In afwachting",
  submitted: "Ingediend",
  approved: "Goedgekeurd",
  rejected: "Afgewezen",
};

const STATUS_COLORS: Record<string, string> = {
  pending: "var(--muted)",
  submitted: "var(--primary)",
  approved: "#22c55e",
  rejected: "#ef4444",
};

function fmt(d?: string | null) {
  if (!d) return null;
  return new Date(d).toLocaleDateString("nl-NL", { day: "numeric", month: "short" });
}

export default function DeliverablesTracker({ weddingId, wvId, configs, isPlanner, isVendor, isCouple }: Props) {
  const endpoint = `/api/weddings/${weddingId}/vendors/${wvId}/deliverables`;
  const suggestions = useId();
  const [deliverables, setDeliverables] = useState<Deliverable[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    fetch(endpoint, { signal: controller.signal }).then(async response => {
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (!controller.signal.aborted) setDeliverables(data.deliverables);
    }).catch(() => {
      if (!controller.signal.aborted) setError("Opleveringen laden is mislukt.");
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [endpoint]);

  const { remove, hidden } = useUndoRemoval<string>(`deliverables-${wvId}`, async id => {
    const response = await fetch(`${endpoint}/${id}`, { method: "DELETE" });
    if (!response.ok) throw new Error();
    setDeliverables(rows => rows.filter(row => row.id !== id));
  });
  async function save(data: Record<string, unknown>, id?: string) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(id ? `${endpoint}/${id}` : endpoint, {
        method: id ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data),
      });
      if (!response.ok) throw new Error();
      const { deliverable } = await response.json();
      setDeliverables(rows => id ? rows.map(row => row.id === id ? deliverable : row) : [...rows, deliverable]);
      return true;
    } catch {
      setError("Opslaan is mislukt. Probeer het opnieuw.");
      return false;
    } finally { setBusy(false); }
  }
  const [adding, setAdding] = useState(false);
  const [newLabel, setNewLabel] = useState("");
  const [newDue, setNewDue] = useState("");

  const inputStyle = {
    padding: "0.5rem 0.75rem",
    borderRadius: "0.5rem",
    border: "1px solid var(--border)",
    fontSize: "var(--text-md)",
    background: "white",
  };

  async function addDeliverable() {
    if (!newLabel.trim()) return;
    const label = newLabel.trim();
    const template = configs.find(item => item.label === label);
    if (!await save({ key: template?.key ?? label, label, dueDate: newDue || null, approvalRequired: template?.approvalRequired ?? false })) return;
    setNewLabel(""); setNewDue(""); setAdding(false);
  }

  return (
    <div className="card" style={{ padding: "1.5rem" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "var(--space-6)" }}>
        <h3 className="text-sm font-semibold" style={{ color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>Opleveringen</h3>
        {(isPlanner || isVendor || isCouple) && (
          <button onClick={() => setAdding(!adding)} style={{ fontSize: "var(--text-base)", color: "var(--primary)", background: "none", border: "none", cursor: "pointer" }}>
            + Toevoegen
          </button>
        )}
      </div>

      {adding && (
        <div style={{ display: "flex", gap: "var(--space-3)", marginBottom: "var(--space-6)", flexWrap: "wrap" }}>
          <datalist id={suggestions}>{configs.map(item => <option key={item.key} value={item.label} />)}</datalist>
          <input list={suggestions} aria-label="Naam oplevering" placeholder="Naam oplevering" value={newLabel} onChange={e => setNewLabel(e.target.value)} style={{ ...inputStyle, flex: 1, minWidth: "140px" }} />
          <DatePicker value={newDue} onChange={v => setNewDue(v)} className="" style={{ ...inputStyle, width: "140px" }} />
          <button disabled={busy || loading || !newLabel.trim()} onClick={addDeliverable} style={{ padding: "0.5rem 1rem", borderRadius: "0.5rem", background: "var(--primary)", color: "white", border: "none", cursor: "pointer", fontSize: "var(--text-md)" }}>
            Toevoegen
          </button>
        </div>
      )}

      {error && <p role="alert">{error}</p>}
      {loading ? <p role="status">Opleveringen laden…</p> : deliverables.length === 0 ? (
        <p style={{ fontSize: "var(--text-md)", color: "var(--muted)", fontStyle: "italic" }}>Nog geen opleveringen.</p>
      ) : (
        <div style={{ display: "grid", gap: "var(--space-3)" }}>
          {deliverables.filter(d => !hidden.has(d.id)).map(d => (
            <div key={d.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0.75rem", background: "var(--blush-soft)", borderRadius: "0.5rem" }}>
              <div>
                <div style={{ fontSize: "var(--text-md)", fontWeight: 600, color: "var(--charcoal)" }}>{d.label}</div>
                {d.dueDate && <div style={{ fontSize: "var(--text-sm)", color: "var(--muted)" }}>Deadline: {fmt(d.dueDate)}</div>}
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)" }}>
                <select
                  value={d.status}
                  aria-label={`Status van ${d.label}`}
                  onChange={e => void save({ status: e.target.value }, d.id)}
                  disabled={busy || !(isPlanner || isVendor || isCouple)}
                  style={{ fontSize: "var(--text-sm)", fontWeight: 600, color: STATUS_COLORS[d.status] ?? "var(--muted)", border: "none", background: "transparent", cursor: "pointer" }}
                >
                  {Object.entries(STATUS_LABELS).map(([k, v]) => (
                    <option disabled={isVendor && ["approved", "rejected"].includes(k)} key={k} value={k}>{v}</option>
                  ))}
                </select>
                {isPlanner && (
                  <button aria-label={`${d.label} verwijderen`} onClick={() => remove(d.id, d.label, d.id)} style={{ fontSize: "var(--text-xl)", color: "var(--muted)", background: "none", border: "none", cursor: "pointer", lineHeight: 1 }}>×</button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
