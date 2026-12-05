import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import AdminEvents from "./AdminEvents";

export default async function AdminEventsPage() {
  const user = await getSession();
  if (user?.role !== "admin") redirect("/dashboard");
  const [events, vendors] = await Promise.all([
    prisma.weddingEvent.findMany({
      include: { exhibits: { where: { vendor: { archivedAt: null } }, select: { vendorId: true } } },
      orderBy: [{ startsOn: "desc" }, { title: "asc" }],
    }),
    prisma.vendor.findMany({
      where: { archivedAt: null },
      select: { id: true, name: true, city: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return <AdminEvents vendors={vendors} events={events.map(({ exhibits, description, ...event }) => ({
    ...event, startsOn: event.startsOn.toISOString().slice(0, 10), endsOn: event.endsOn.toISOString().slice(0, 10),
    description: description ?? "", vendorIds: exhibits.map(item => item.vendorId),
  }))} />;
}
