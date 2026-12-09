"use client";

import { useDraftUndo } from "@/components/DraftUndo";
import Link from "next/link";
import { useRouter } from "next/navigation";
import UploadZone, { uploadForm, useFileUpload } from "@/components/UploadZone";
import DatePicker from "@/components/DatePicker";
import { useState } from "react";
import { EVENT_KINDS, eventDates } from "@/lib/event-labels";

type EventForm = { id?: string; title: string; kind: string; startsOn: string; endsOn: string; location: string; description: string; ticketUrl?: string | null; vendorIds: string[] };
type Vendor = { id: string; name: string; city: string | null };
const empty: EventForm = { title: "", kind: "beurs", startsOn: "", endsOn: "", location: "", description: "", vendorIds: [] };

export default function AdminEvents({ events, vendors, vendorMode = false }: { events: (EventForm & { id: string })[]; vendors: Vendor[]; vendorMode?: boolean }) {
  const router = useRouter();
  const [form, setForm] = useState<EventForm | null>(null);
  const upload = useFileUpload();
  const [photo, setPhoto] = useState<File | null>(null);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const selected = new Set(form?.vendorIds);
  const search = query.trim().toLocaleLowerCase("nl");
  const matches = search ? vendors.filter(vendor => !selected.has(vendor.id) &&
    `${vendor.name} ${vendor.city ?? ""}`.toLocaleLowerCase("nl").includes(search)).slice(0, 12) : [];
  const patch = (change: Partial<EventForm>) => setForm(current => current && ({ ...current, ...change }));

  const undo = useDraftUndo<string>((id, position) => setForm(current => {
    if (!current || current.vendorIds.includes(id)) return current;
    const vendorIds = [...current.vendorIds];
    vendorIds.splice(position, 0, id);
    return { ...current, vendorIds };
  }));

  function edit(next: EventForm) {
    undo.clear();
    upload.reset();
    setPhoto(null);
    setForm(next);
    setQuery("");
    setMessage("");
    setError("");
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!form || busy) return;
    setBusy(true);
    setError("");
    try {
      const payload = new FormData();
      payload.set("event", JSON.stringify(form));
      const endpoint = vendorMode ? "/api/vendor/evenementen" : "/api/admin/evenementen";
      if (photo) {
        const saved = await upload.run([photo], (file, progress) => {
          payload.set("photo", file);
          return uploadForm<{ id: string }>(endpoint, payload, progress);
        }, ([result]) => {
          patch({ id: result.id });
          setPhoto(null);
        });
        if (!saved) return;
      } else {
        const res = await fetch(endpoint, { method: "POST", body: payload });
        if (!res.ok) throw new Error((await res.json()).error ?? "Opslaan is mislukt.");
        setForm(null);
      }
      setMessage("Evenement gepubliceerd.");
      router.refresh();
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "Opslaan is mislukt.");
    } finally { setBusy(false); }
  }

  return (
    <div className="ddp-workspace mx-auto max-w-5xl px-5 py-7 sm:px-8">
      <Link href={vendorMode ? "/leveranciers/mijn-profiel" : "/admin"} className="text-sm text-gold-deep">{vendorMode ? "← Mijn profiel" : "← Beheer"}</Link>
      <header className="mb-6 mt-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="ddp-display">{vendorMode ? "Mijn evenementen" : "Evenementen beheren"}</h1>
        {!form && <button className="ddp-btn-primary" type="button" onClick={() => edit(empty)}>Evenement toevoegen</button>}
      </header>
      {message && <p className="my-3" role="status">{message}</p>}
      {form && <form className="ddp-card mb-6" onSubmit={save}>
        <h2 className="dash-section-title mb-4">{form.id ? "Evenement bewerken" : "Nieuw evenement"}</h2>
        <fieldset disabled={busy} className="grid min-w-0 gap-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid min-w-0 gap-1 text-sm">Naam
              <input required maxLength={120} className="ddp-input" value={form.title} onChange={event => patch({ title: event.target.value })} />
            </label>
            <label className="grid min-w-0 gap-1 text-sm">Type
              <select className="ddp-select" value={form.kind} onChange={event => patch({ kind: event.target.value })}>
                {Object.entries(EVENT_KINDS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              </select>
            </label>
            <div className="grid min-w-0 gap-1 text-sm"><span>Begindatum</span><DatePicker label="Begindatum" value={form.startsOn} onChange={value => patch({ startsOn: value })} /></div>
            <div className="grid min-w-0 gap-1 text-sm"><span>Einddatum (optioneel)</span><DatePicker label="Einddatum (optioneel)" value={form.endsOn} min={form.startsOn} onChange={value => patch({ endsOn: value })} /></div>
          </div>
          <div className="grid gap-2"><span className="text-sm">Evenementfoto (optioneel)</span>
            <UploadZone multiple={false} maxMB={8} accept="image/jpeg,image/png,image/webp" label="Evenementfoto kiezen"
              disabled={busy} selection={photo ? [photo] : []} state={upload.state && { ...upload.state, retryFiles: [] }}
              onFiles={([file]) => { upload.reset(); setPhoto(file); }} />
          </div>
          <label className="grid min-w-0 gap-1 text-sm">Locatie
            <input required maxLength={160} className="ddp-input" value={form.location} onChange={event => patch({ location: event.target.value })} />
          </label>
          <label className="grid min-w-0 gap-1 text-sm">Programma en beschrijving
            <textarea rows={3} maxLength={4000} className="ddp-input" value={form.description} onChange={event => patch({ description: event.target.value })} />
          </label>
          <label className="grid min-w-0 gap-1 text-sm">Link voor tickets of aanmelden (optioneel)
            <input type="url" maxLength={2048} placeholder="https://" className="ddp-input" value={form.ticketUrl ?? ""} onChange={event => patch({ ticketUrl: event.target.value })} />
          </label>
          {vendorMode ? <p className="text-sm text-muted">Je bedrijf staat als deelnemer op de evenementpagina en in het beursfilter van de catalogus.</p> : <section aria-label="Deelnemende leveranciers" className="space-y-2">
            <label className="grid min-w-0 gap-1 text-sm">Leveranciers zoeken
              <input type="search" className="ddp-input" value={query} onChange={event => setQuery(event.target.value)} />
            </label>
            {search && (matches.length ? <ul className="divide-y divide-border border-y border-border">
              {matches.map(vendor => <li key={vendor.id}><button type="button" className="ddp-btn-ghost w-full justify-start text-left"
                onClick={() => { patch({ vendorIds: [...form.vendorIds, vendor.id] }); setQuery(""); }}>
                {vendor.name}{vendor.city ? ` · ${vendor.city}` : ""} toevoegen
              </button></li>)}
            </ul> : <p className="text-sm text-muted">Geen beschikbare leveranciers gevonden.</p>)}
            {selected.size > 0 && <ul className="flex flex-wrap gap-2">
              {vendors.filter(vendor => selected.has(vendor.id)).map(vendor => <li key={vendor.id}><button type="button" className="ddp-btn-secondary"
                aria-label={`${vendor.name} verwijderen uit deelnemers`} onClick={() => {
                  undo.remember(vendor.id, form.vendorIds.indexOf(vendor.id), vendor.name);
                  patch({ vendorIds: form.vendorIds.filter(id => id !== vendor.id) });
                }}>{vendor.name} ×</button></li>)}
            </ul>}
            {undo.controls}
          </section>}
          {error && <p className="text-sm text-danger" role="alert">{error}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="submit" className="ddp-btn-primary">{busy ? "Bezig…" : "Publiceren"}</button>
            <button type="button" className="ddp-btn-secondary" onClick={() => setForm(null)}>{message ? "Sluiten" : "Annuleren"}</button>
          </div>
        </fieldset>
      </form>}
      <ul className="divide-y divide-border border-y border-border">
        {events.map(event => <li key={event.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
          <div className="min-w-0"><Link className="break-words font-medium" href={`/evenementen/${event.id}`}>{event.title}</Link>
            <p className="text-sm text-muted">{eventDates(event.startsOn, event.endsOn)} · {event.location} · {event.vendorIds.length} deelnemers</p>
          </div>
          <button type="button" className="ddp-btn-secondary" disabled={busy} onClick={() => edit(event)}>Bewerken</button>
        </li>)}
      </ul>
      {!events.length && !form && <p className="mt-4 text-muted">Er zijn nog geen evenementen toegevoegd.</p>}
    </div>
  );
}
