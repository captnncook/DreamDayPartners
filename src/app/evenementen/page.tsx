import { publicMetadata } from "@/lib/public-metadata";
import { connection } from "next/server";
import Link from "next/link";
import PublicPageShell from "@/components/PublicPageShell";
import WeddingEventList from "@/components/WeddingEventList";
import { listWeddingEvents } from "@/lib/wedding-events";
import { eventToday } from "@/lib/event-labels";

export const metadata = publicMetadata(
  "/evenementen", "Evenementen",
  "Bekijk bruidsbeurzen en open dagen en vind de leveranciers die er aanwezig zijn.",
);

export default async function EventsPage() {
  await connection();
  const events = await listWeddingEvents();
  const today = eventToday();
  const upcoming = events.filter(event => event.endsOn >= today);
  const past = events.filter(event => event.endsOn < today).reverse();
  return (
    <PublicPageShell title="Evenementen" prose={false} intro="Ontdek bruidsbeurzen en open dagen. Bekijk per evenement welke leveranciers je er kunt ontmoeten of achteraf kunt terugvinden.">
      <section>
        <h2 className="dash-section-title mb-3">Binnenkort</h2>
        {upcoming.length ? <WeddingEventList events={upcoming} /> : <p className="text-muted">Er staan op dit moment geen evenementen gepland.</p>}
      </section>
      {past.length > 0 && <section className="mt-8">
        <h2 className="dash-section-title mb-3">Afgelopen evenementen</h2>
        <WeddingEventList events={past} />
      </section>}
      <nav aria-label="Inspiratie" className="mt-8">
        <Link href="/blog" className="ddp-btn-secondary">Lees de DreamDay-blog</Link>
      </nav>
    </PublicPageShell>
  );
}
