"use client";

import { useState } from "react";
import WeddingLocationFields from "./WeddingLocationFields";
import { useLang } from "./LangProvider";

export default function WeddingLocationEditor({ weddingId, initialCity, initialProvince }: {
  weddingId: string;
  initialCity: string;
  initialProvince: string;
}) {
  const { lang } = useLang();
  const en = lang === "en";
  const [location, setLocation] = useState({ city: initialCity, province: initialProvince });
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setStatus("saving");
    try {
      const response = await fetch(`/api/weddings/${weddingId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locationCity: location.city.trim(), province: location.province }),
      });
      setStatus(response.ok ? "saved" : "error");
    } catch {
      setStatus("error");
    }
  }

  return (
    <section className="ddp-card mb-6">
      <h2 className="mb-2">{en ? "Your location" : "Jullie woonplaats"}</h2>
      <p className="mb-4 text-sm text-muted">{en ? "We use this to show nearby vendors first." : "We gebruiken dit om leveranciers in jullie buurt bovenaan te tonen."}</p>
      <form onSubmit={save} className="space-y-4">
        <fieldset disabled={status === "saving"}>
          <WeddingLocationFields {...location} onChange={(city, province) => { setLocation({ city, province }); setStatus("idle"); }} />
        </fieldset>
        <button className="ddp-btn-primary" disabled={status === "saving"}>{en ? "Save location" : "Locatie opslaan"}</button>
        {status === "saved" && <p role="status">{en ? "Location saved" : "Locatie opgeslagen"}</p>}
        {status === "error" && <p role="alert" style={{ color: "var(--danger)" }}>{en ? "Location could not be saved." : "Locatie kon niet worden opgeslagen."}</p>}
      </form>
    </section>
  );
}
