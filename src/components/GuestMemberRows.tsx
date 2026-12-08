"use client";

import { useDraftUndo } from "./DraftUndo";
import { Plus, X } from "lucide-react";

export type GuestMember = {
  name: string;
  isChild: boolean;
  hasAllergies: boolean;
  allergies: string;
  dietary: string;
  email: string;
};

export const emptyGuestMember: GuestMember = {
  name: "", isChild: false, hasAllergies: false, allergies: "", dietary: "", email: "",
};

export default function GuestMemberRows({ members, onChange, group, english = false, details = true, dietary = false }: {
  members: GuestMember[];
  onChange: (members: GuestMember[]) => void;
  group: "single" | "family" | "group";
  english?: boolean;
  details?: boolean;
  dietary?: boolean;
}) {
  const undo = useDraftUndo<GuestMember>((member, index) => {
    const next = [...members];
    next.splice(index, 0, member);
    onChange(next);
  }, english);
  const update = (index: number, patch: Partial<GuestMember>) =>
    onChange(members.map((member, position) => position === index ? { ...member, ...patch } : member));

  return (
    <div className="grid gap-3">
      {members.map((member, index) => (
        <fieldset key={index} className="min-w-0 rounded-xl border border-border p-3">
          {group !== "single" && <legend className="px-1 text-sm">{english ? "Guest" : "Gast"} {index + 1}</legend>}
          <div className={`grid items-end gap-3 ${group === "group" ? "sm:grid-cols-2 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,.85fr)_auto_minmax(0,1fr)]" : "sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_auto]"}`}>
            <label className="grid min-w-0 gap-1 text-sm">{english ? "Full name" : "Volledige naam"}
              <input required maxLength={160} className="ddp-input" value={member.name} onChange={event => update(index, { name: event.target.value })} />
            </label>
            <label className="grid min-w-0 gap-1 text-sm">{english ? "Age group" : "Leeftijdsgroep"}
              <select className="ddp-select" value={member.isChild ? "child" : "adult"} onChange={event => update(index, { isChild: event.target.value === "child" })}>
                <option value="adult">{english ? "Adult" : "Volwassene"}</option>
                <option value="child">{english ? "Child" : "Kind"}</option>
              </select>
            </label>
            {details && <label className="flex min-h-11 items-center gap-2 text-sm">
              <input type="checkbox" checked={member.hasAllergies} onChange={event => update(index, { hasAllergies: event.target.checked, ...(event.target.checked ? {} : { allergies: "" }) })} />
              {english ? "Has allergies" : "Heeft allergieën"}
            </label>}
            {group === "group" && <label className="grid min-w-0 gap-1 text-sm">{english ? "Email address" : "E-mailadres"}
              <input required type="email" maxLength={254} className="ddp-input" value={member.email} onChange={event => update(index, { email: event.target.value })} />
            </label>}
          </div>
          {details && (member.hasAllergies || dietary) && <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {member.hasAllergies && <label className="grid min-w-0 gap-1 text-sm">{english ? "Which allergies?" : "Welke allergieën?"}
              <input required maxLength={1000} className="ddp-input" value={member.allergies} onChange={event => update(index, { allergies: event.target.value })} />
            </label>}
            {dietary && <label className="grid min-w-0 gap-1 text-sm">{english ? "Dietary requirements (optional)" : "Dieetwensen (optioneel)"}
              <input maxLength={1000} className="ddp-input" value={member.dietary} onChange={event => update(index, { dietary: event.target.value })} />
            </label>}
          </div>}
          {index > 0 && members.length > 2 && <button className="ddp-btn-secondary mt-3" type="button" onClick={() => {
            undo.remember(member, index, member.name || (english ? "Guest" : "Gast"));
            onChange(members.filter((_, position) => position !== index));
          }}>
            <X size={15} />{english ? "Remove guest" : "Gast verwijderen"}
          </button>}
        </fieldset>
      ))}
      {group !== "single" && members.length < 20 && undo.controls}
      {group !== "single" && members.length < 20 && <button type="button" className="ddp-btn-secondary justify-self-start" onClick={() => onChange([...members, { ...emptyGuestMember }])}>
        <Plus size={16} />{english ? "Add guest" : "Gast toevoegen"}
      </button>}
    </div>
  );
}
