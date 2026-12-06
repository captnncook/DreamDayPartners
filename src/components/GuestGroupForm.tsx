"use client";

import SegmentedControl from "@/components/SegmentedControl";

import { useState } from "react";
import GuestMemberRows, { emptyGuestMember } from "./GuestMemberRows";

export default function GuestGroupForm({ weddingId, sideNames, onAdded, onCancel }: {
  weddingId: string; sideNames: [string, string]; onAdded: (message: string) => void; onCancel: () => void;
}) {
  const [type, setType] = useState<"family" | "group">("family");
  const [name, setName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [side, setSide] = useState("both");
  const [members, setMembers] = useState([{ ...emptyGuestMember }, { ...emptyGuestMember }]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (saving) return;
    if (!name.trim() || members.some(member => !member.name.trim() || (member.hasAllergies && !member.allergies.trim()))) {
      setError("Vul de groepsnaam, alle gastnamen en aangevinkte allergieën in.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const response = await fetch(`/api/weddings/${weddingId}/guests/bulk`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          notify: type === "family" ? { kind: "family", contactEmail } : { kind: "group" },
          guests: members.map((member, index) => ({
            name: member.name, side, isChild: member.isChild,
            allergies: member.hasAllergies ? member.allergies : null,
            email: type === "group" ? member.email : index === 0 ? contactEmail : null,
            groupName: name, groupType: type,
          })),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      onAdded(`${result.imported} ${result.imported === 1 ? "gast" : "gasten"} toegevoegd.${result.skipped ? ` ${result.skipped} dubbele namen overgeslagen.` : ""}`);
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "De gasten konden niet worden toegevoegd.");
    } finally { setSaving(false); }
  }

  return (
    <form className="ddp-card mb-6 space-y-4" onSubmit={save}>
      <h2 className="dash-section-title">Familie of groep toevoegen</h2>
      <fieldset disabled={saving} className="grid min-w-0 gap-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <fieldset className="grid gap-1 text-sm">
            <legend>Type</legend>
            <SegmentedControl value={type}>
              {(["family", "group"] as const).map(kind => <button key={kind} type="button" aria-pressed={type === kind}
                onClick={() => setType(kind)}>{kind === "family" ? "Familie" : "Groep"}</button>)}
            </SegmentedControl>
          </fieldset>
          <label className="grid gap-1 text-sm">{type === "family" ? "Familienaam" : "Groepsnaam"}
            <input required maxLength={120} className="ddp-input" value={name} onChange={event => setName(event.target.value)} />
          </label>
          <label className="grid gap-1 text-sm">Kant
            <select className="ddp-select" value={side} onChange={event => setSide(event.target.value)}>
              <option value="both">Beiden</option><option value="bride">{sideNames[0]}</option><option value="groom">{sideNames[1]}</option>
            </select>
          </label>
        </div>
        {type === "family" && <label className="grid gap-1 text-sm">E-mailadres hoofdaanmelder (gast 1)
          <input required type="email" maxLength={254} className="ddp-input" value={contactEmail} onChange={event => setContactEmail(event.target.value)} />
        </label>}
        <p className="text-sm text-muted">{type === "family" ? "De hoofdaanmelder krijgt de bevestiging voor de hele familie." : "Elk opgegeven e-mailadres krijgt een bevestiging."}</p>
        <GuestMemberRows members={members} onChange={setMembers} group={type} />
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <div className="flex flex-wrap gap-2">
          <button type="submit" className="ddp-btn-primary">Gasten toevoegen</button>
          <button type="button" className="ddp-btn-secondary" onClick={onCancel}>Annuleren</button>
        </div>
      </fieldset>
    </form>
  );
}
