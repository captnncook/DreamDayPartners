"use client";

import Image from "next/image";
import { useState, useEffect, useRef } from "react";
import { useParams } from "next/navigation";
import { Check, Plus, X } from "lucide-react";
import { translations, type Lang } from "@/lib/i18n";

type WeddingInfo = { title: string; date: string; venue?: string | null };
type GuestRow = { name: string; isChild: boolean; dietary: string; allergies: string };
type Kind = "single" | "family" | "group";
const emptyGuest: GuestRow = { name: "", isChild: false, dietary: "", allergies: "" };

// Guests can independently choose their language without a DreamDay account.
export default function RsvpPage() {
  const { token } = useParams<{ token: string }>();
  const [wedding, setWedding] = useState<WeddingInfo | null>();
  const [personal, setPersonal] = useState(false);
  const [kind, setKind] = useState<Kind>("single");
  const [groupName, setGroupName] = useState("");
  const [email, setEmail] = useState("");
  const [attendance, setAttendance] = useState("confirmed");
  const [guests, setGuests] = useState<GuestRow[]>([{ ...emptyGuest }]);
  const [lang, setLang] = useState<Lang>("nl");
  const [saving, setSaving] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
  const registrationKey = useRef<string | null>(null);
  const t = translations[lang].rsvp;
  const nl = lang === "nl";
  const choices = { single: nl ? "Alleen" : "On my own", family: nl ? "Als familie" : "As a family", group: nl ? "Als groep" : "As a group" };

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/rsvp/${token}`, { signal: controller.signal }).then(async response => {
      if (!response.ok) throw new Error();
      const result = await response.json();
      setWedding(result.wedding);
      setPersonal(result.personal === true);
    }).catch(() => { if (!controller.signal.aborted) setWedding(null); });
    return () => controller.abort();
  }, [token]);

  function updateGuest(index: number, patch: Partial<GuestRow>) {
    setGuests(current => current.map((guest, position) => position === index ? { ...guest, ...patch } : guest));
  }

  function chooseKind(value: Kind) {
    setKind(value);
    setGuests(current => value === "single" ? current.slice(0, 1)
      : current.length === 1 ? [...current, { ...emptyGuest }] : current);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (saving) return;
    if (guests.some(guest => !guest.name.trim()) || (kind !== "single" && !groupName.trim())) {
      setError(nl ? "Vul alle namen in." : "Enter all names.");
      return;
    }
    setSaving(true);
    setError("");
    registrationKey.current ??= crypto.randomUUID();
    try {
      const response = await fetch(`/api/rsvp/${token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, lang, kind, groupName, guests, rsvpStatus: attendance, registrationKey: registrationKey.current }),
      });
      if (!response.ok) throw new Error();
      setSubmitted(true);
    } catch {
      setError(nl ? "Je reactie kon niet worden opgeslagen. Probeer het opnieuw." : "Your response could not be saved. Try again.");
    } finally { setSaving(false); }
  }

  if (!wedding) return <main className="p-8 text-center"><p role="status">{wedding === null ? t.notFound : t.loading}</p></main>;
  const date = new Intl.DateTimeFormat(nl ? "nl-NL" : "en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Amsterdam" }).format(new Date(wedding.date));

  return (
    <main className="mx-auto max-w-2xl px-4 py-6 sm:px-7 sm:py-10" lang={lang}>
      <div className="mb-5 flex items-center justify-between gap-3">
        <Image src="/images/logo.svg" alt="DreamDay Platform" width={34} height={34} />
        <div className="flex gap-2">
          {(["nl", "en"] as const).map(value => <button key={value} type="button" className="ddp-chip uppercase" aria-pressed={lang === value} onClick={() => setLang(value)}>{value}</button>)}
        </div>
      </div>
      <header className="ddp-card ddp-light-panel mb-4 text-center">
        <h1 className="ddp-display break-words">{wedding.title}</h1>
        <p className="mt-2 capitalize text-muted">{date}{wedding.venue ? ` · ${wedding.venue}` : ""}</p>
      </header>
      {submitted ? (
        <section className="ddp-card ddp-card-glass text-center" role="status">
          <Check className="mx-auto mb-2 text-primary" aria-hidden="true" />
          <h2 className="ddp-display">{t.thanks}</h2>
          <p className="mt-2 break-all text-muted">{t.confirmedThanks} {email}.</p>
        </section>
      ) : (
        <form className="ddp-card ddp-card-glass space-y-5" onSubmit={submit}>
          <h2 className="dash-section-title">{nl ? "Geef je reactie door" : "Send your response"}</h2>
          {!personal && <fieldset className="grid gap-2">
            <legend className="mb-2 text-sm">{nl ? "Hoe meld je je aan?" : "Who are you responding for?"}</legend>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(choices) as Kind[]).map(value => (
                <button key={value} type="button" aria-pressed={kind === value} className={kind === value ? "ddp-btn-primary" : "ddp-btn-secondary"} onClick={() => chooseKind(value)}>{choices[value]}</button>
              ))}
            </div>
          </fieldset>}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1 text-sm">{t.email}
              <input required type="email" autoComplete="email" maxLength={254} className="ddp-input" value={email} onChange={event => setEmail(event.target.value)} />
            </label>
            <label className="grid gap-1 text-sm">{t.attendance}
              <select className="ddp-select" value={attendance} onChange={event => setAttendance(event.target.value)}>
                <option value="confirmed">{t.coming}</option><option value="declined">{t.notComing}</option>
              </select>
            </label>
          </div>
          {kind !== "single" && <label className="grid gap-1 text-sm">{kind === "family" ? (nl ? "Familienaam" : "Family name") : (nl ? "Groepsnaam" : "Group name")}
            <input required maxLength={120} className="ddp-input" value={groupName} onChange={event => setGroupName(event.target.value)} />
          </label>}
          <div className="grid gap-3">
            {guests.map((guest, index) => (
              <fieldset key={index} className="grid gap-3 rounded-xl border border-border p-3">
                {kind !== "single" && <legend className="px-1 text-sm">{t.guestName} {index + 1}</legend>}
                <div className="flex items-end gap-2">
                  <label className="grid min-w-0 flex-1 gap-1 text-sm">{nl ? "Volledige naam" : "Full name"}
                    <input required maxLength={160} className="ddp-input" value={guest.name} onChange={event => updateGuest(index, { name: event.target.value })} />
                  </label>
                  {index > 0 && guests.length > 2 && <button className="ddp-icon-button" type="button" aria-label={nl ? "Gast verwijderen" : "Remove guest"} onClick={() => setGuests(current => current.filter((_, position) => position !== index))}><X size={17} /></button>}
                </div>
                {attendance === "confirmed" && <>
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={guest.isChild} onChange={event => updateGuest(index, { isChild: event.target.checked })} />{t.child}</label>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="grid gap-1 text-sm">{t.dietary}<input className="ddp-input" maxLength={1000} value={guest.dietary} onChange={event => updateGuest(index, { dietary: event.target.value })} /></label>
                    <label className="grid gap-1 text-sm">{t.allergies}<input className="ddp-input" maxLength={1000} value={guest.allergies} onChange={event => updateGuest(index, { allergies: event.target.value })} /></label>
                  </div>
                </>}
              </fieldset>
            ))}
            {kind !== "single" && guests.length < 20 && <button type="button" className="ddp-btn-secondary justify-self-start" onClick={() => setGuests(current => [...current, { ...emptyGuest }])}><Plus size={16} />{t.addGuest}</button>}
          </div>
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          <button type="submit" className="ddp-btn-primary w-full" disabled={saving}>{saving ? t.submitting : t.submit}</button>
        </form>
      )}
    </main>
  );
}
