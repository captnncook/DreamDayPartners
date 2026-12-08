"use client";

import { useRemoveIntakeItem } from "./IntakeRemoval";
import { useUndoRemoval } from "@/components/UndoRemoval";

import { useState } from "react";
import { Building2, Plus, Trash2, Edit2, Check, X } from "lucide-react";

type VenueRoom = {
  id: string;
  name: string;
  function: string;
  capacity: number | "";
  notes: string;
};

const FUNCTIONS = ["Ceremonie", "Diner", "Feest / dans", "Bruidskamer", "Bar / lounge", "Fotostudio", "Overig"];

const EMPTY: Omit<VenueRoom, "id"> = { name: "", function: "Ceremonie", capacity: "", notes: "" };

interface Props {
  intakeData: Record<string, unknown>;
  onUpdate: (data: Record<string, unknown>) => void;
  isVendor: boolean;
  isPlanner: boolean;
  vendorId?: string;
}

type ProfileRoom = {
  id: string; name: string;
  ceremonyMax: number | null; receptionMax: number | null; dinnerMax: number | null; partyMax: number | null;
};

export default function VenueRooms({ intakeData, onUpdate, isVendor, isPlanner, vendorId }: Props) {
  const canEdit = isVendor || isPlanner;
  const raw = intakeData.venueRooms as VenueRoom[] | undefined;
  const [rooms, setRooms] = useState<VenueRoom[]>(raw ?? []);
  const [editingId, setEditingId] = useState<string | "new" | null>(null);
  const [form, setForm] = useState(EMPTY);
  const [importing, setImporting] = useState(false);

  // Zalen die de trouwlocatie al op haar eigen profiel heeft ingericht
  // (met capaciteit per functie) hoefde ze hier tot nu toe met minder
  // detail opnieuw in te typen. Eén klik zet ze over i.p.v. dat.
  async function importFromProfile() {
    if (!vendorId) return;
    setImporting(true);
    try {
      const res = await fetch(`/api/catalogus/${vendorId}`);
      if (!res.ok) return;
      const data = await res.json();
      const profileRooms: ProfileRoom[] = data.vendor?.venueRooms ?? [];
      if (profileRooms.length === 0) return;
      const imported: VenueRoom[] = profileRooms.map((r) => ({
        id: `r-${r.id}`,
        name: r.name,
        function: "Overig",
        capacity: r.partyMax ?? r.receptionMax ?? r.dinnerMax ?? r.ceremonyMax ?? "",
        notes: "",
      }));
      const existingIds = new Set(rooms.map((r) => r.id));
      save([...rooms, ...imported.filter((r) => !existingIds.has(r.id))]);
    } finally {
      setImporting(false);
    }
  }

  const removeItem = useRemoveIntakeItem();
  const removal = useUndoRemoval("VenueRooms", async (id: string) => {
    await removeItem("venueRooms", id);
    setRooms(current => current.filter(row => row.id !== id));
  });

  function save(updated: VenueRoom[]) {
    setRooms(updated);
    onUpdate({ venueRooms: updated });
  }

  function startAdd() { setEditingId("new"); setForm(EMPTY); }
  function startEdit(r: VenueRoom) { setEditingId(r.id); setForm({ name: r.name, function: r.function, capacity: r.capacity, notes: r.notes }); }

  function saveRoom() {
    if (!form.name.trim()) return;
    const room: VenueRoom = { id: editingId === "new" ? `r-${Date.now()}` : editingId!, ...form };
    if (editingId === "new") save([...rooms, room]);
    else save(rooms.map(r => r.id === editingId ? room : r));
    setEditingId(null);
  }

  const totalCapacity = rooms.reduce((s, r) => s + (Number(r.capacity) || 0), 0);

  const inputStyle: React.CSSProperties = { width: "100%", padding: "0.5rem 0.75rem", borderRadius: "0.5rem", border: "1px solid var(--border)", fontSize: "var(--text-md)", background: "white", color: "var(--foreground)" };

  return (
    <div className="ddp-card">
      <div className="ddp-module-heading">
        <div className="flex items-center gap-2">
          <Building2 className="w-4 h-4" style={{ color: "var(--primary)" }} />
          <div>
            <h3 className="font-semibold text-sm">Beschikbare ruimtes</h3>
            {rooms.length > 0 && (
              <p style={{ fontSize: "0.7rem", color: "var(--muted)", marginTop: "1px" }}>
                {rooms.length} ruimte{rooms.length !== 1 ? "s" : ""} · {totalCapacity > 0 ? `${totalCapacity} p. totaal` : ""}
              </p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-3">
          {canEdit && isVendor && vendorId && (
            <button onClick={importFromProfile} disabled={importing} title="Zet de zalen van je eigen profiel hierheen over"
              style={{ fontSize: "var(--text-base)", color: "var(--muted)", background: "none", border: "1px solid var(--border)", borderRadius: "8px", padding: "0.3rem 0.625rem", cursor: "pointer", fontWeight: 600 }}>
              {importing ? "Overnemen…" : "Overnemen uit profiel"}
            </button>
          )}
          {canEdit && (
            <button onClick={startAdd} style={{ fontSize: "var(--text-base)", color: "var(--primary)", background: "none", border: "none", cursor: "pointer", fontWeight: 600, display: "flex", alignItems: "center", gap: "0.2rem" }}>
              <Plus className="w-3.5 h-3.5" /> Ruimte toevoegen
            </button>
          )}
        </div>
      </div>

      {editingId === "new" && (
        <RoomForm form={form} setForm={setForm} onSave={saveRoom} onCancel={() => setEditingId(null)} inputStyle={inputStyle} />
      )}

      {rooms.length === 0 && editingId !== "new" && (
        <p style={{ fontSize: "var(--text-md)", color: "var(--muted)", fontStyle: "italic" }}>
          {canEdit ? "Voeg de ruimtes toe die beschikbaar zijn op de locatie." : "Nog geen ruimtes geconfigureerd."}
        </p>
      )}

      <div className="space-y-2">
        {rooms.filter(row => !removal.hidden.has(row.id)).map(room => (
          <div key={room.id}>
            {editingId === room.id ? (
              <RoomForm form={form} setForm={setForm} onSave={saveRoom} onCancel={() => setEditingId(null)} inputStyle={inputStyle} />
            ) : (
              <div style={{ background: "var(--accent)", border: "1px solid var(--border)", borderRadius: "10px", padding: "0.75rem 1rem" }}>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div style={{ fontWeight: 600, fontSize: "var(--text-lg)" }}>{room.name}</div>
                    <div style={{ fontSize: "var(--text-sm)", color: "var(--muted)", marginTop: "1px" }}>
                      {room.function}{room.capacity ? ` · max. ${room.capacity} personen` : ""}
                    </div>
                    {room.notes && <div style={{ fontSize: "var(--text-base)", color: "var(--foreground)", marginTop: "var(--space-2)" }}>{room.notes}</div>}
                  </div>
                  {canEdit && (
                    <div className="flex gap-1.5 flex-shrink-0">
                      <button onClick={() => startEdit(room)} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--muted)", display: "flex" }}>
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button onClick={() => removal.remove(room.id, room.name, room.id)} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--muted)", display: "flex" }}>
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function RoomForm({ form, setForm, onSave, onCancel, inputStyle }: {
  form: Omit<VenueRoom, "id">;
  setForm: React.Dispatch<React.SetStateAction<Omit<VenueRoom, "id">>>;
  onSave: () => void;
  onCancel: () => void;
  inputStyle: React.CSSProperties;
}) {
  return (
    <div style={{ background: "var(--accent)", border: "1px solid var(--border)", borderRadius: "10px", padding: "0.875rem", marginBottom: "var(--space-5)" }} className="space-y-2">
      <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Naam ruimte *" style={inputStyle} />
      <div className="grid grid-cols-2 gap-2">
        <select value={form.function} onChange={e => setForm(f => ({ ...f, function: e.target.value }))} style={inputStyle}>
          {FUNCTIONS.map(fn => <option key={fn} value={fn}>{fn}</option>)}
        </select>
        <input type="number" value={form.capacity} onChange={e => setForm(f => ({ ...f, capacity: e.target.value ? Number(e.target.value) : "" }))} placeholder="Max. personen" style={inputStyle} />
      </div>
      <input value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} placeholder="Extra info (optioneel)" style={inputStyle} />
      <div className="flex gap-2">
        <button onClick={onSave} style={{ background: "var(--primary)", color: "white", border: "none", borderRadius: "8px", padding: "0.3rem 0.75rem", cursor: "pointer", display: "flex", alignItems: "center", gap: "var(--space-1)", fontSize: "var(--text-base)" }}>
          <Check className="w-3.5 h-3.5" /> Opslaan
        </button>
        <button onClick={onCancel} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--muted)", display: "flex", alignItems: "center" }}>
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
