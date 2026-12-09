import { prisma } from "./prisma";

export async function listWeddingEvents() {
  const events = await prisma.weddingEvent.findMany({
    select: { id: true, title: true, kind: true, startsOn: true, endsOn: true, location: true, displayPhoto: { select: { version: true } } },
    orderBy: [{ startsOn: "asc" }, { title: "asc" }],
  });
  return events.map(event => ({ ...event, startsOn: event.startsOn.toISOString().slice(0, 10), endsOn: event.endsOn.toISOString().slice(0, 10) }));
}

export type WeddingEventSummary = Awaited<ReturnType<typeof listWeddingEvents>>[number];
