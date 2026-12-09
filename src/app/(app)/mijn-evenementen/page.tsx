import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import AdminEvents from "../admin/evenementen/AdminEvents";

export default async function VendorEventsPage() {
  const user = await getSession();
  if (user?.role !== "vendor") redirect("/dashboard");
  const vendor = await prisma.vendor.findFirst({
    where: { userId: user.id, archivedAt: null }, select: { id: true },
  });
  if (!vendor) redirect("/dashboard");
  const events = await prisma.weddingEvent.findMany({
    where: { organizerVendorId: vendor.id },
    include: { exhibits: { where: { vendor: { archivedAt: null } }, select: { vendorId: true } } },
    orderBy: [{ startsOn: "desc" }, { title: "asc" }],
  });
  return <AdminEvents vendorMode vendors={[]} events={events.map(({ exhibits, description, ...event }) => ({
    ...event, startsOn: event.startsOn.toISOString().slice(0, 10), endsOn: event.endsOn.toISOString().slice(0, 10),
    description: description ?? "", vendorIds: exhibits.map(item => item.vendorId),
  }))} />;
}
