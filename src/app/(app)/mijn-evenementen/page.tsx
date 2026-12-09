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
  const reviews = await prisma.notification.findMany({
    where: { userId: user.id, type: "event_attendance_review" },
    orderBy: { createdAt: "desc" }, take: 10, select: { id: true, content: true },
  });
  return <>{reviews.length > 0 && <section className="ddp-card mx-auto my-6 max-w-5xl">
    <h2 className="dash-section-title">Je deelnameaanvragen</h2>
    <ul>{reviews.map(review => <li key={review.id} className="py-2">{review.content}</li>)}</ul>
  </section>}<AdminEvents vendorMode vendors={[]} events={events.map(({ exhibits, description, ...event }) => ({
    ...event, startsOn: event.startsOn.toISOString().slice(0, 10), endsOn: event.endsOn.toISOString().slice(0, 10),
    description: description ?? "", vendorIds: exhibits.map(item => item.vendorId),
  }))} /></>;
}
