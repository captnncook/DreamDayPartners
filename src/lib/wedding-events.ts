import { prisma } from "./prisma";

import { eventToday } from "./event-labels";

export async function listWeddingEvents(upcomingLimit?: number) {
  const events = await prisma.weddingEvent.findMany({
    ...(upcomingLimit && { where: { endsOn: { gte: new Date(eventToday()) } }, take: upcomingLimit }),
    select: { id: true, title: true, kind: true, startsOn: true, endsOn: true, location: true, displayPhoto: { select: { version: true } } },
    orderBy: [{ startsOn: "asc" }, { title: "asc" }],
  });
  return events.map(event => ({ ...event, startsOn: event.startsOn.toISOString().slice(0, 10), endsOn: event.endsOn.toISOString().slice(0, 10) }));
}

export type WeddingEventSummary = Awaited<ReturnType<typeof listWeddingEvents>>[number];
