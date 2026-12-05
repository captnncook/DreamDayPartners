"use client";

import Image from "next/image";
import { useState, useEffect, useRef } from "react";
import { useParams } from "next/navigation";
import { Check } from "lucide-react";
import GuestMemberRows, { emptyGuestMember } from "@/components/GuestMemberRows";
import { translations, type Lang } from "@/lib/i18n";

type WeddingInfo = { title: string; date: string; venue?: string | null };
type Kind = "single" | "family" | "group";

// Guests can independently choose their language without a DreamDay account.
export default function RsvpPage() {
  const { token } = useParams<{ token: string }>();
  const [wedding, setWedding] = useState<WeddingInfo | null>();
  const [personal, setPersonal] = useState(false);
  const [kind, setKind] = useState<Kind>("single");
  const [groupName, setGroupName] = useState("");
  const [email, setEmail] = useState("");
  const [attendance, setAttendance] = useState("confirmed");
  const [guests, setGuests] = useState([{ ...emptyGuestMember }]);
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

  function chooseKind(value: Kind) {
    setKind(value);
    setGuests(current => value === "single" ? current.slice(0, 1)
      : current.length === 1 ? [...current, { ...emptyGuestMember }] : current);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (saving) return;
    if (guests.some(guest => !guest.name.trim() || (attendance === "confirmed" && guest.hasAllergies && !guest.allergies.trim())) || (kind !== "single" && !groupName.trim())) {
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
        body: JSON.stringify({
          email, lang, kind, groupName, rsvpStatus: attendance, registrationKey: registrationKey.current,
          guests: guests.map(guest => ({
            ...guest, allergies: attendance === "confirmed" && guest.hasAllergies ? guest.allergies : null,
            dietary: attendance === "confirmed" ? guest.dietary : null,
          })),
        }),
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
    <main className="mx-auto max-w-4xl px-4 py-6 sm:px-7 sm:py-10" lang={lang}>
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
          <p className="mt-2 break-all text-muted">{kind === "group" ? (nl ? "De bevestiging gaat naar de opgegeven e-mailadressen." : "A confirmation goes to each provided email address.") : `${t.confirmedThanks} ${email}.`}</p>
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
            {kind !== "group" && <label className="grid gap-1 text-sm">{kind === "family" ? (nl ? "E-mailadres hoofdaanmelder (gast 1)" : "Main contact’s email (guest 1)") : t.email}
              <input required type="email" autoComplete="email" maxLength={254} className="ddp-input" value={email} onChange={event => setEmail(event.target.value)} />
            </label>}
            <label className="grid gap-1 text-sm">{t.attendance}
              <select className="ddp-select" value={attendance} onChange={event => setAttendance(event.target.value)}>
                <option value="confirmed">{t.coming}</option><option value="declined">{t.notComing}</option>
              </select>
            </label>
          </div>
          {kind !== "single" && <label className="grid gap-1 text-sm">{kind === "family" ? (nl ? "Familienaam" : "Family name") : (nl ? "Groepsnaam" : "Group name")}
            <input required maxLength={120} className="ddp-input" value={groupName} onChange={event => setGroupName(event.target.value)} />
          </label>}
          <GuestMemberRows members={guests} onChange={setGuests} group={kind} english={!nl}
            details={attendance === "confirmed"} dietary />
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          <button type="submit" className="ddp-btn-primary w-full" disabled={saving}>{saving ? t.submitting : t.submit}</button>
        </form>
      )}
    </main>
  );
}
