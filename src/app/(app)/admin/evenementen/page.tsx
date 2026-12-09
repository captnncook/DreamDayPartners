import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { reviewAttendance } from "@/lib/event-attendance";
import AdminEvents from "./AdminEvents";

export default async function AdminEventsPage() {
  const user = await getSession();
  if (user?.role !== "admin") redirect("/dashboard");
  const [events, vendors, requests] = await Promise.all([
    prisma.weddingEvent.findMany({
      include: { exhibits: { where: { vendor: { archivedAt: null } }, select: { vendorId: true } } },
      orderBy: [{ startsOn: "desc" }, { title: "asc" }],
    }),
    prisma.vendor.findMany({
      where: { archivedAt: null },
      select: { id: true, name: true, city: true },
      orderBy: { name: "asc" },
    }),
    prisma.eventAttendanceRequest.findMany({include: {event: {select: {title: true}}, vendor: {select: {name: true}}}, orderBy: {event: {title: "asc"}}}),
  ]);

  return <>{requests.length > 0 && <section className="ddp-card mx-auto my-6 max-w-5xl">
    <h2 className="dash-section-title">Aanvragen voor deelname</h2>
    {requests.map(request => <div key={request.eventId + request.vendorId} className="flex flex-wrap items-center gap-3 border-b border-border py-3">
      <span className="mr-auto">{request.vendor.name} · {request.event.title}</span>
      <form action={reviewAttendance.bind(null, request.eventId, request.vendorId, true)}><button className="ddp-btn-primary">Goedkeuren</button></form>
      <form action={reviewAttendance.bind(null, request.eventId, request.vendorId, false)}><button className="ddp-btn-secondary">Afwijzen</button></form>
    </div>)}
  </section>}<AdminEvents vendors={vendors} events={events.map(({ exhibits, description, ...event }) => ({
    ...event, startsOn: event.startsOn.toISOString().slice(0, 10), endsOn: event.endsOn.toISOString().slice(0, 10),
    description: description ?? "", vendorIds: exhibits.map(item => item.vendorId),
  }))} /></>;
}
