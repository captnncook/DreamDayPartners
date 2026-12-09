"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "./session";
import { prisma } from "./prisma";

export async function requestAttendance(eventId: string) {
  const user = await getSession();
  if (user?.role !== "vendor") throw new Error("Geen toegang.");
  await prisma.$transaction(async tx => {
    const vendor = await tx.vendor.findFirst({ where: { userId: user.id, archivedAt: null } });
    if (!vendor) throw new Error("Geen actief leveranciersprofiel.");
    const event = await tx.weddingEvent.findUniqueOrThrow({ where: { id: eventId }, select: {
      title: true, exhibits: { where: { vendorId: vendor.id }, select: { vendorId: true } },
    } });
    if (event.exhibits.length) return;
    const created = await tx.eventAttendanceRequest.createMany({ data: [{ eventId, vendorId: vendor.id }], skipDuplicates: true });
    if (!created.count) return;
    const admins = await tx.user.findMany({ where: { role: "admin" }, select: { id: true } });
    await tx.notification.createMany({ data: admins.map(admin => ({
      userId: admin.id, type: "event_attendance_request", relatedType: "event", relatedId: eventId,
      content: `${vendor.name} vraagt deelname aan voor ${event.title}. Beoordeel de aanvraag bij Evenementen beheren.`,
    })) });
  });
  revalidatePath(`/evenementen/${eventId}`);
  revalidatePath("/admin/evenementen");
}

export async function reviewAttendance(eventId: string, vendorId: string, approve: boolean) {
  const user = await getSession();
  if (user?.role !== "admin") throw new Error("Geen toegang.");
  await prisma.$transaction(async tx => {
    const removed = await tx.eventAttendanceRequest.deleteMany({ where: { eventId, vendorId } });
    if (!removed.count) return;
    const vendor = await tx.vendor.findUniqueOrThrow({ where: { id: vendorId } });
    const event = await tx.weddingEvent.findUniqueOrThrow({ where: { id: eventId } });
    if (approve) await tx.weddingEventVendor.createMany({ data: [{ eventId, vendorId }], skipDuplicates: true });
    if (vendor.userId) await tx.notification.create({ data: {
      userId: vendor.userId, type: "event_attendance_review", relatedType: "event", relatedId: eventId,
      content: `Je aanvraag voor ${event.title} is ${approve ? "goedgekeurd" : "afgewezen"}.`,
    } });
  });
  revalidatePath(`/evenementen/${eventId}`);
  revalidatePath("/admin/evenementen");
}
