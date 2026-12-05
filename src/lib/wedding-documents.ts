import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { activeVendorBooking, weddingAccessWhere, type WeddingActor } from "./wedding-access";
import { deleteFile, getDownloadUrl } from "./r2";

const noStore = { "Cache-Control": "private, no-store" };

export function documentReadWhere(user: WeddingActor): Prisma.DocumentWhereInput {
  if (user.role === "admin") return {};
  if (user.role === "vendor") {
    return {
      wedding: weddingAccessWhere(user, "portal"),
      OR: [
        { uploadedBy: user.id, visibility: { in: ["team", "private"] }, vendorBookingId: null },
        { visibility: "vendor", vendorBooking: activeVendorBooking(user.id) },
        { uploadedBy: user.id, visibility: "private", vendorBooking: activeVendorBooking(user.id) },
      ],
    };
  }
  return {
    wedding: weddingAccessWhere(user, "team"),
    OR: [
      { visibility: { in: ["team", "vendor"] } },
      { visibility: "couple", wedding: weddingAccessWhere(user, "couple") },
      { uploadedBy: user.id, visibility: { in: ["private", "couple"] } },
    ],
  };
}

export function documentManageWhere(user: WeddingActor, metadataOnly = false): Prisma.DocumentWhereInput {
  if (user.role === "admin") return {};
  return { AND: [
    documentReadWhere(user),
    { OR: [
      { uploadedBy: user.id },
      { visibility: { in: ["team", "vendor", "couple"] }, wedding: weddingAccessWhere(user, metadataOnly && user.role === "couple" ? "couple" : "manage") },
    ] },
  ] };
}

function isWeddingObject(doc: { weddingId: string; fileKey: string; vendorBooking: { weddingId: string } | null }) {
  if (doc.vendorBooking && doc.vendorBooking.weddingId !== doc.weddingId) return false;
  const prefix = `weddings/${doc.weddingId}/`;
  const objectName = doc.fileKey.slice(prefix.length);
  return doc.fileKey.startsWith(prefix) && /^[^/\\?#]+$/.test(objectName) &&
    ![".", ".."].includes(objectName);
}

async function hasUniqueObject(fileKey: string) {
  const matches = await prisma.document.findMany({ where: { fileKey }, take: 2, select: { id: true } });
  return matches.length === 1;
}

export async function downloadWeddingDocument(user: WeddingActor, selector: { id: string; weddingId?: string } | { fileKey: string }, redirect = false) {
  const doc = await prisma.document.findFirst({ where: { AND: [selector, documentReadWhere(user)] }, include: { vendorBooking: { select: { weddingId: true } } } });
  if (!doc || !isWeddingObject(doc) || !(await hasUniqueObject(doc.fileKey))) {
    return Response.json({ error: "Niet gevonden" }, { status: 404, headers: noStore });
  }
  try {
    const url = await getDownloadUrl(doc.fileKey, 60);
    if (redirect) return new Response(null, { status: 302, headers: { ...noStore, Location: url } });
    return Response.json({ url }, { headers: noStore });
  } catch {
    return Response.json({ error: "Kan URL niet genereren" }, { status: 502, headers: noStore });
  }
}

export async function deleteWeddingDocument(user: WeddingActor, selector: { id: string; weddingId?: string }) {
  const where = { AND: [selector, documentManageWhere(user)] };
  const doc = await prisma.document.findFirst({ where, include: { vendorBooking: { select: { weddingId: true } } } });
  if (!doc || !isWeddingObject(doc) || !(await hasUniqueObject(doc.fileKey))) {
    return Response.json({ error: "Niet gevonden" }, { status: 404 });
  }
  const deleted = await prisma.document.deleteMany({ where: { AND: [where, { id: doc.id, fileKey: doc.fileKey }] } });
  if (!deleted.count) return Response.json({ error: "Niet gevonden" }, { status: 404 });
  try {
    await deleteFile(doc.fileKey);
  } catch (error) {
    console.error("Document storage cleanup failed", doc.id, error);
  }
  return Response.json({ ok: true });
}
