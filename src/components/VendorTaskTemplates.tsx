"use client";

import { useDraftUndo } from "./DraftUndo";
import { useEffect, useState } from "react";

type Template = { title: string; description: string };

export default function VendorTaskTemplates() {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    fetch("/api/vendor/task-templates").then(async response => {
      if (!response.ok) throw new Error();
      const { templates } = await response.json();
      setTemplates(templates);
      setLoaded(true);
    }).catch(() => setMessage("De standaardtaken konden niet worden geladen."));
  }, []);

  const undo = useDraftUndo<Template>((item, index) => setTemplates(current => {
    const next = [...current];
    next.splice(index, 0, item);
    return next;
  }));

  function update(index: number, patch: Partial<Template>) {
    setTemplates(current => current.map((item, position) => position === index ? { ...item, ...patch } : item));
    setMessage("");
  }

  return (
    <form className="ddp-card mb-6 space-y-4" onSubmit={async event => {
      event.preventDefault();
      setSaving(true);
      try {
        const response = await fetch("/api/vendor/task-templates", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ templates }),
        });
        if (!response.ok) throw new Error();
        setTemplates((await response.json()).templates);
        undo.clear();
        setMessage("Standaardtaken opgeslagen.");
      } catch {
        setMessage("De standaardtaken konden niet worden opgeslagen.");
      } finally {
        setSaving(false);
      }
    }}>
      <h2 className="dash-section-title">Standaardtaken voor bruidsparen</h2>
      <p className="text-sm text-muted">Gebruik deze standaardtaken bij het aanmaken van een taak in een bruiloft.</p>
      <fieldset disabled={!loaded || saving} className="space-y-3">
        {templates.map((item, index) => (
          <div key={index} className="grid gap-2 rounded-xl border border-border p-3">
            <label className="grid gap-1 text-sm">Taaknaam
              <input required maxLength={200} className="ddp-input" value={item.title} onChange={event => update(index, { title: event.target.value })} />
            </label>
            <label className="grid gap-1 text-sm">Omschrijving
              <textarea maxLength={4000} className="ddp-input" value={item.description} onChange={event => update(index, { description: event.target.value })} />
            </label>
            <button type="button" className="ddp-btn-secondary justify-self-start" onClick={() => {
              undo.remember(item, index, item.title || "Standaardtaak");
              setTemplates(current => current.filter((_, position) => position !== index));
              setMessage("");
            }}>Verwijderen</button>
          </div>
        ))}
        {templates.length < 30 && undo.controls}
        <div className="flex flex-wrap gap-2">
          <button type="button" className="ddp-btn-secondary" disabled={templates.length >= 30}
            onClick={() => { setTemplates(current => [...current, { title: "", description: "" }]); setMessage(""); }}>
            Standaardtaak toevoegen
          </button>
          <button type="submit" className="ddp-btn-primary">Opslaan</button>
        </div>
      </fieldset>
      {message && <p role="status" className="text-sm">{message}</p>}
    </form>
  );
}
