import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { activeVendorBooking, canAccessWedding, type WeddingActor } from "./wedding-access";
import { documentReadWhere } from "./wedding-documents";

export const budgetItemVendor = { vendor: { select: { name: true } } } as const;

export async function weddingBudgetAccess(user: WeddingActor, weddingId: string) {
  if (user.role !== "vendor") {
    return await canAccessWedding(user, weddingId, "team")
      ? { manage: true, bookings: [] as { id: string; vendorId: string }[] } : null;
  }
  const bookings = await prisma.weddingVendor.findMany({
    where: { weddingId, ...activeVendorBooking(user.id) },
    select: { id: true, vendorId: true },
    orderBy: { id: "asc" },
  });
  return bookings.length ? { manage: false, bookings } : null;
}

type BudgetAccess = NonNullable<Awaited<ReturnType<typeof weddingBudgetAccess>>>;
export function budgetItemsWhere(access: BudgetAccess): Prisma.BudgetItemWhereInput {
  return access.manage ? {} : { vendorId: { in: access.bookings.map(booking => booking.vendorId) } };
}

export function invoiceHref(value: string | null, weddingId: string) {
  if (!value) return null;
  if (value.startsWith(`/api/weddings/${weddingId}/files/`)) {
    const file = value.slice(`/api/weddings/${weddingId}/files/`.length);
    return /^[a-zA-Z0-9_-]+\?download=1$/.test(file) ? value : null;
  }
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

export function validBudgetAmount(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

export async function budgetItemInput(body: Record<string, unknown>, user: WeddingActor, weddingId: string, access: BudgetAccess) {
  const { category, description, estimated, actual, payStatus, invoiceUrl, invoiceDocumentId } = body;
  if ((category !== undefined && (typeof category !== "string" || !category.trim() || category.length > 100)) ||
      (description !== undefined && (typeof description !== "string" || !description.trim() || description.length > 400)) ||
      (estimated !== undefined && !validBudgetAmount(estimated)) ||
      (actual !== undefined && !validBudgetAmount(actual)) ||
      (payStatus !== undefined && (!access.manage || typeof payStatus !== "string" || !["pending", "deposit_paid", "paid"].includes(payStatus)))) return null;

  let invoice: string | null | undefined;
  if (invoiceDocumentId !== undefined && invoiceDocumentId !== null && invoiceDocumentId !== "") {
    if (typeof invoiceDocumentId !== "string" || !/^[a-zA-Z0-9_-]+$/.test(invoiceDocumentId)) return null;
    const file = await prisma.document.findFirst({
      where: { AND: [documentReadWhere(user), {
        id: invoiceDocumentId,
        weddingId,
        category: "factuur",
        visibility: { in: ["team", "vendor"] },
        ...(access.manage ? {} : { vendorBookingId: { in: access.bookings.map(booking => booking.id) } }),
      }] },
      select: { id: true },
    });
    if (!file) return null;
    invoice = `/api/weddings/${weddingId}/files/${file.id}?download=1`;
  } else if (invoiceUrl !== undefined || invoiceDocumentId !== undefined) {
    if (invoiceUrl != null && typeof invoiceUrl !== "string") return null;
    invoice = typeof invoiceUrl === "string" && invoiceUrl.trim() ? invoiceHref(invoiceUrl.trim(), weddingId) : null;
    // Internal attachments always go through the scoped document lookup above.
    if (typeof invoiceUrl === "string" && invoiceUrl.trim() && (!invoice || invoice.startsWith("/"))) return null;
  }

  return {
    category: typeof category === "string" ? category.trim() : undefined,
    description: typeof description === "string" ? description.trim() : undefined,
    estimated,
    actual,
    payStatus: typeof payStatus === "string" ? payStatus : undefined,
    invoiceUrl: invoice,
  };
}
