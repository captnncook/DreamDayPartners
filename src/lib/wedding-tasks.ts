import { prisma } from "./prisma";
import { canAccessWedding, timelineVendorAccess, type WeddingActor } from "./wedding-access";

export async function weddingTaskAccess(user: WeddingActor, weddingId: string) {
  if (user.role !== "vendor") {
    return await canAccessWedding(user, weddingId, "team") ? { manage: true, bookingIds: [] as string[] } : null;
  }
  const { bookings, canCoordinate } = await timelineVendorAccess(user, weddingId);
  return bookings.length ? { manage: canCoordinate, bookingIds: bookings.map(booking => booking.id) } : null;
}

export const taskInclude = {
  assignedUser: { select: { id: true, name: true, role: true } },
  vendorBooking: { select: { vendor: { select: { name: true } } } },
} as const;

export function taskPermissions(task: { assignedTo: string | null; vendorBookingId: string | null; sourceFieldKey: string | null; category: string }, userId: string, access: NonNullable<Awaited<ReturnType<typeof weddingTaskAccess>>>) {
  const owns = !task.sourceFieldKey && (
    (task.vendorBookingId !== null && access.bookingIds.includes(task.vendorBookingId)) ||
    (task.vendorBookingId === null && task.category === "vendor" && task.assignedTo === userId)
  );
  return { canEdit: access.manage || owns, canUpdateStatus: access.manage || owns || task.assignedTo === userId };
}

export function parseTaskDeadline(value: unknown) {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? date : false;
}

export async function coupleAssignee(weddingId: string) {
  const wedding = await prisma.wedding.findUnique({
    where: { id: weddingId },
    select: { owner: { select: { id: true, role: true } }, teamMembers: { where: { role: "couple", user: { role: "couple" } }, select: { userId: true }, orderBy: { createdAt: "asc" }, take: 1 } },
  });
  return wedding?.owner.role === "couple" ? wedding.owner.id : wedding?.teamMembers[0]?.userId ?? null;
}
