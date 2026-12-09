import { preparePhoto } from "./display-photo";
import { getSession, isSessionRequestAllowed } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { withErrorLogging } from "@/lib/apiErrorLogging";
import { EVENT_KINDS } from "@/lib/event-labels";

function parseDate(value: unknown) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? date : null;
}

export function eventPost(role: "admin" | "vendor") {
  return withErrorLogging(async (req: Request) => {
    const user = await getSession();
    if (user?.role !== role || !isSessionRequestAllowed(req)) return Response.json({ error: "Geen toegang." }, { status: 403 });
    const ownVendor = role === "vendor" ? await prisma.vendor.findFirst({
      where: { userId: user.id, archivedAt: null }, select: { id: true },
    }) : null;
    if (role === "vendor" && !ownVendor) return Response.json({ error: "Geen actief leveranciersprofiel." }, { status: 403 });
    const multipart = req.headers.get("content-type")?.startsWith("multipart/form-data");
    const form = multipart ? await req.formData().catch(() => null) : null;
    let body;
    try {
      body = multipart ? JSON.parse(String(form?.get("event"))) : await req.json();
    } catch { return Response.json({ error: "Ongeldige evenementgegevens." }, { status: 400 }); }
    const file = form?.get("photo");
    const photo = file ? await preparePhoto(file, 1440).catch(() => null) : null;
    if (file && !photo) return Response.json({ error: "Kies een JPG-, PNG- of WebP-foto van maximaal 8 MB." }, { status: 400 });
    const title = typeof body?.title === "string" ? body.title.trim() : "";
    const location = typeof body?.location === "string" ? body.location.trim() : "";
    const description = typeof body?.description === "string" ? body.description.trim() : "";
    const ticketUrl = typeof body?.ticketUrl === "string" ? body.ticketUrl.trim() : "";
    if (ticketUrl && (ticketUrl.length > 2048 || !URL.canParse(ticketUrl) || new URL(ticketUrl).protocol !== "https:")) {
      return Response.json({ error: "Gebruik een geldig https-adres voor tickets." }, { status: 400 });
    }
    const kind = body?.kind;
    const id = body?.id;
    const startsOn = parseDate(body?.startsOn);
    const endsOn = parseDate(body?.endsOn || body?.startsOn);
    if (!title || title.length > 120 || !location || location.length > 160 || description.length > 4000 ||
      typeof kind !== "string" || !Object.hasOwn(EVENT_KINDS, kind) || !startsOn || !endsOn || endsOn < startsOn ||
      (id !== undefined && typeof id !== "string") || !Array.isArray(body?.vendorIds) ||
      body.vendorIds.length > 300 || !body.vendorIds.every((value: unknown) => typeof value === "string")) {
      return Response.json({ error: "Controleer titel, datum, locatie en leveranciers." }, { status: 400 });
    }
    const vendorIds = ownVendor ? [ownVendor.id] : Array.from(new Set<string>(body.vendorIds));
    const result = await prisma.$transaction(async tx => {
      const vendors = await tx.vendor.findMany({ where: { id: { in: vendorIds }, archivedAt: null }, select: { id: true } });
      if (vendors.length !== vendorIds.length) return null;
      const data = { ...(body.ticketUrl !== undefined && { ticketUrl: ticketUrl || null }), title, kind, location, startsOn, endsOn, description: description || null };
      if (!id) {
        return tx.weddingEvent.create({ data: { ...data, ...(photo && { displayPhoto: { create: photo } }), organizerVendorId: ownVendor?.id, exhibits: { createMany: { data: vendorIds.map(vendorId => ({ vendorId })) } } }, select: { id: true } });
      }
      const updated = await tx.weddingEvent.updateMany({ where: { id, ...(ownVendor && { organizerVendorId: ownVendor.id }) }, data });
      if (!updated.count) return null;
      if (photo) await tx.eventPhoto.upsert({ where: { id }, create: { id, ...photo }, update: photo });
      if (ownVendor) return { id };
      await tx.weddingEventVendor.deleteMany({ where: { eventId: id } });
      if (vendorIds.length) await tx.weddingEventVendor.createMany({ data: vendorIds.map(vendorId => ({ vendorId, eventId: id })) });
      return { id };
    });
    return result ? Response.json(result, { status: id ? 200 : 201 })
      : Response.json({ error: "Het evenement of een geselecteerde leverancier is niet meer beschikbaar." }, { status: 409 });
  });
}
