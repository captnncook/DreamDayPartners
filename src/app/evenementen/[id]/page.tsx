import { cache } from "react";
import { publicMetadata } from "@/lib/public-metadata";
import { notFound } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import PublicPageShell from "@/components/PublicPageShell";
import { EVENT_KINDS, eventDates } from "@/lib/event-labels";
import { fixtureVendorFilter } from "@/lib/fixture-vendors";

const getEvent = cache(async (id: string) => {
  const event = await prisma.weddingEvent.findUnique({
    where: { id },
    include: { displayPhoto: { select: { version: true } }, exhibits: {
      where: { vendor: { archivedAt: null, ...fixtureVendorFilter() } },
      select: { vendor: { select: { id: true, name: true, city: true } } },
      orderBy: { vendor: { name: "asc" } },
    } },
  });
  if (!event) notFound();
  return event;
});

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props) {
  const event = await getEvent((await params).id);
  return publicMetadata(`/evenementen/${event.id}`, event.title, event.description?.trim() || `${event.title} in ${event.location}. Bekijk de deelnemende trouwleveranciers.`);
}

export default async function EventDetailPage({ params }: Props) {
  const event = await getEvent((await params).id);
  return (
    <PublicPageShell title={event.title} prose={false} intro={`${EVENT_KINDS[event.kind] ?? EVENT_KINDS.overig} · ${eventDates(event.startsOn.toISOString().slice(0, 10), event.endsOn.toISOString().slice(0, 10))} · ${event.location}`} spatialDetail>
      <Link href="/evenementen" className="text-sm text-gold-deep">← Alle evenementen</Link>
      {event.displayPhoto && <img src={`/api/fotos/evenement/${event.id}?v=${event.displayPhoto.version}`} alt="" className="mt-5 max-h-96 w-full rounded-3xl object-cover" />}
      {event.description && <p className="mt-6 whitespace-pre-line break-words">{event.description}</p>}
      <section className="mt-8">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="dash-section-title">Deelnemende leveranciers</h2>
          {event.exhibits.length > 0 && <Link className="ddp-btn-secondary" href={`/leveranciers?evenement=${event.id}`}>Bekijk in catalogus</Link>}
        </div>
        {event.exhibits.length ? <ul className="divide-y divide-border border-y border-border">
          {event.exhibits.map(({ vendor }) => <li key={vendor.id}><Link href={`/leveranciers/${vendor.id}`} className="dash-row">
            <span>{vendor.name}</span>{vendor.city && <span className="ml-auto text-sm text-muted">{vendor.city}</span>}
          </Link></li>)}
        </ul> : <p className="text-muted">De deelnemers zijn nog niet gepubliceerd.</p>}
      </section>
    </PublicPageShell>
  );
}
