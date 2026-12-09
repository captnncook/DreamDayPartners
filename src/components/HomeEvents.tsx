"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import WeddingEventList from "./WeddingEventList";
import { eventToday } from "@/lib/event-labels";
import type { WeddingEventSummary } from "@/lib/wedding-events";

export default function HomeEvents() {
  const [events, setEvents] = useState<WeddingEventSummary[]>([]);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/evenementen", { signal: controller.signal }).then(res => res.ok ? res.json() : null)
      .then(data => {
        if (!data || controller.signal.aborted) return;
        const today = eventToday();
        setEvents((data.events as WeddingEventSummary[]).filter(event => event.endsOn >= today).slice(0, 3));
      }).catch(() => {});
    return () => controller.abort();
  }, []);

  return (
    <section id="evenementen" className="px-5 py-12 md:py-16">
      <div className="mx-auto max-w-[1040px] grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] md:gap-10">
        <div>
          <h2 className="ddp-display">Evenementen</h2>
          <p className="mt-2 max-w-md text-muted">Een leverancier gesproken op een bruidsbeurs of open dag? Zoek het evenement op en vind het bedrijf terug in de deelnemerslijst.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/evenementen" className="ddp-btn-secondary">Bekijk evenementen</Link>
            <Link href="/blog" className="ddp-btn-ghost">Blog</Link>
          </div>
        </div>
        {events.length > 0 && <WeddingEventList events={events} />}
      </div>
    </section>
  );
}
