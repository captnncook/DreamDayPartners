import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { activeVendorBooking, weddingAccessWhere, type WeddingActor } from "./wedding-access";

type GuestAction = "read" | "write" | "export";

export const guestListSelect = {
  id: true, name: true, email: true, phone: true, side: true, rsvpStatus: true,
  dietary: true, allergies: true, plusOne: true, isChild: true, tableId: true, groupName: true, groupType: true, groupId: true,
  seatingTable: { select: { id: true, label: true } },
} satisfies Prisma.GuestSelect;

export function guestWeddingWhere(user: WeddingActor, action: GuestAction): Prisma.WeddingWhereInput {
  if (action === "read") return weddingAccessWhere(user, "team");
  const memberRoles = action === "export" ? ["admin", "planner"] : ["admin", "planner", "couple"];
  if (!["admin", "planner", "couple"].includes(user.role)) return { id: { in: [] } };
  return {
    AND: [weddingAccessWhere(user, "team"), {
      OR: [{ ownerId: user.id }, { teamMembers: { some: { userId: user.id, role: { in: memberRoles } } } }],
    }],
  };
}

export async function canAccessGuests(user: WeddingActor, weddingId: string, action: GuestAction) {
  return Boolean(await prisma.wedding.findFirst({
    where: { AND: [{ id: weddingId }, guestWeddingWhere(user, action)] }, select: { id: true },
  }));
}

export type GuestSummary = {
  total: number;
  confirmed: number;
  pending: number;
  dietaryCount: number;
  allergyCount: number;
};

export async function bookingGuestData(user: WeddingActor, weddingId: string, bookingId: string) {
  if (user.role !== "vendor") {
    if (!(await canAccessGuests(user, weddingId, "read"))) return { guests: [], totalGuests: 0, guestSummary: null };
    const guests = await prisma.guest.findMany({
      where: { weddingId, wedding: guestWeddingWhere(user, "read") },
      select: { id: true, name: true, dietary: true, allergies: true, rsvpStatus: true, side: true },
    });
    return { guests, totalGuests: guests.length, guestSummary: null };
  }

  const booking = await prisma.weddingVendor.findFirst({
    where: { id: bookingId, weddingId, ...activeVendorBooking(user.id) },
    select: { vendor: { select: { category: true } } },
  });
  const category = booking?.vendor.category;
  const providesFood = ["catering", "bakker", "bar", "koffiebar", "trouwlocatie"].includes(category ?? "");
  if (!providesFood && !["vervoer", "hotel"].includes(category ?? "")) {
    return { guests: [], totalGuests: 0, guestSummary: null };
  }
  const where = { weddingId, wedding: { vendors: { some: { id: bookingId, ...activeVendorBooking(user.id) } } } };
  const [counts, dietary, allergy] = await Promise.all([
    prisma.guest.groupBy({ by: ["rsvpStatus"], where, _count: { _all: true } }),
    providesFood ? prisma.guest.count({ where: { ...where, rsvpStatus: "confirmed", dietary: { notIn: [""] } } }) : 0,
    providesFood ? prisma.guest.count({ where: { ...where, rsvpStatus: "confirmed", allergies: { notIn: [""] } } }) : 0,
  ]);
  const total = counts.reduce((sum, row) => sum + row._count._all, 0);
  const count = (statuses: string[]) => counts.filter((row) => statuses.includes(row.rsvpStatus))
    .reduce((sum, row) => sum + row._count._all, 0);
  const guestSummary: GuestSummary = {
    total, confirmed: count(["confirmed"]), pending: count(["invited", "pending", "no_response"]),
    dietaryCount: dietary, allergyCount: allergy,
  };
  return { guests: [], totalGuests: total, guestSummary };
}
