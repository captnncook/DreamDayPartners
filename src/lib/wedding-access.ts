import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";

export type WeddingActor = { id: string; role: string };
type WeddingPermission = "team" | "portal" | "manage" | "invite" | "couple";

const teamRoles = ["admin", "planner", "team_member", "couple"];
const managerRoles = ["admin", "planner", "team_member"];
const invitationRoles = ["admin", "planner", "couple"];

export function activeVendorBooking(userId: string): Prisma.WeddingVendorWhereInput {
  return { portalAccess: true, vendor: { userId } };
}

export function weddingAccessWhere(user: WeddingActor, permission: WeddingPermission): Prisma.WeddingWhereInput {
  if (user.role === "admin" && permission !== "couple") return {};
  if (user.role === "vendor" && permission === "portal") {
    return { vendors: { some: activeVendorBooking(user.id) } };
  }
  const roles = permission === "manage" ? managerRoles
    : permission === "invite" ? invitationRoles
    : permission === "couple" ? ["couple"]
    : teamRoles;
  if (!roles.includes(user.role)) return { id: { in: [] } };
  return { OR: [{ ownerId: user.id }, { teamMembers: { some: { userId: user.id, role: { in: roles } } } }] };
}

export async function canAccessWedding(user: WeddingActor, weddingId: string, permission: WeddingPermission) {
  return Boolean(await prisma.wedding.findFirst({
    where: { AND: [{ id: weddingId }, weddingAccessWhere(user, permission)] },
    select: { id: true },
  }));
}

export function bookingAccessWhere(user: WeddingActor, manage = false): Prisma.WeddingVendorWhereInput {
  if (user.role === "vendor" && !manage) return activeVendorBooking(user.id);
  return { wedding: weddingAccessWhere(user, manage ? "manage" : "team") };
}

export async function weddingThreadWhere(user: WeddingActor, weddingId: string): Promise<Prisma.MessageThreadWhereInput> {
  if (user.role !== "vendor") return { weddingId, wedding: weddingAccessWhere(user, "team") };
  const bookings = await prisma.weddingVendor.findMany({
    where: { weddingId, ...activeVendorBooking(user.id) },
    select: { vendorId: true },
  });
  return { weddingId, type: "vendor", vendorId: { in: bookings.map(({ vendorId }) => vendorId) } };
}

export async function timelineVendorAccess(user: WeddingActor, weddingId: string) {
  const bookings = user.role === "vendor" ? await prisma.weddingVendor.findMany({
    where: { weddingId, ...activeVendorBooking(user.id) },
    select: { id: true, vendorId: true, vendor: { select: { category: true, isPremium: true, disabledModules: true } } },
    orderBy: { id: "asc" },
  }) : [];
  return {
    bookings,
    canCoordinate: bookings.some(({ vendor }) => ["weddingplanner", "ceremoniemeester"].includes(vendor.category)),
  };
}

export async function timelineVisibilityWhere(user: WeddingActor, weddingId: string): Promise<Prisma.DraaiboekItemWhereInput> {
  if (user.role !== "vendor") return {};
  const { bookings, canCoordinate } = await timelineVendorAccess(user, weddingId);
  if (canCoordinate) return {};
  const ids = bookings.map(({ vendorId }) => vendorId);
  if (!ids.length) return { id: { in: [] } };
  return { OR: [
    { isPublic: true, vendorBookingId: null },
    { vendorBookingId: { in: bookings.map(({ id }) => id) } },
    { vendorId: { in: ids } },
    { visibleVendorIds: { hasSome: ids } },
  ] };
}

export async function timelineEditWhere(user: WeddingActor, weddingId: string): Promise<Prisma.DraaiboekItemWhereInput> {
  if (user.role !== "vendor") return {};
  const { bookings, canCoordinate } = await timelineVendorAccess(user, weddingId);
  return canCoordinate ? {} : { vendorBookingId: { in: bookings.map(({ id }) => id) } };
}

export function timelineVendorItems(vendorId: string, bookingId: string): Prisma.DraaiboekItemWhereInput {
  return { OR: [{ vendorBookingId: bookingId }, { vendorId }, { visibleVendorIds: { has: vendorId } }] };
}

export async function isWeddingAssignee(assignee: unknown, weddingId: string) {
  if (assignee === undefined || assignee === null || assignee === "") return true;
  if (typeof assignee !== "string") return false;
  const user = await prisma.user.findUnique({ where: { id: assignee }, select: { id: true, role: true } });
  return user !== null && canAccessWedding(user, weddingId, "portal");
}
