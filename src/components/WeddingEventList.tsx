import Link from "next/link";
import { EVENT_KINDS, eventDates } from "@/lib/event-labels";
import type { WeddingEventSummary } from "@/lib/wedding-events";

export default function WeddingEventList({ events }: { events: WeddingEventSummary[] }) {
  return (
    <ul className="divide-y divide-border border-y border-border">
      {events.map(event => <li key={event.id}>
        <Link href={`/evenementen/${event.id}`} className="dash-row gap-3 px-1 py-4 no-underline">
          {event.displayPhoto && <img loading="lazy" src={`/api/fotos/evenement/${event.id}?v=${event.displayPhoto.version}`} alt="" className="h-20 w-24 rounded-xl object-cover sm:w-32" />}
          <div className="min-w-0 flex-1">
            <p className="text-sm text-muted">{EVENT_KINDS[event.kind] ?? EVENT_KINDS.overig}</p>
            <h3 className="text-xl">{event.title}</h3>
            <p className="text-sm text-muted">{eventDates(event.startsOn, event.endsOn)} · {event.location}</p>
          </div>
          <span aria-hidden="true">→</span>
        </Link>
      </li>)}
    </ul>
  );
}
