import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSession, isSessionRequestAllowed } from "@/lib/session";
import { authorizeWeddingVendor } from "@/lib/vendorAuth";
import { syncIntakeTasks } from "@/lib/intakeTasks";
import { withErrorLogging } from "@/lib/apiErrorLogging";

type Params = { params: Promise<{ id: string; wvId: string }> };

async function PATCHHandler(req: NextRequest, { params }: Params) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

  if (!isSessionRequestAllowed(req)) return NextResponse.json({ error: "Geen toegang" }, { status: 403 });

  const { id: weddingId, wvId } = await params;
  const auth = await authorizeWeddingVendor(user, wvId, weddingId, "collaborate");
  if (!auth.ok) return auth.response;

  const body = await req.json();
  const patch = body.intakePatch;
  if (patch !== undefined && (!patch || typeof patch !== "object" || Array.isArray(patch))) {
    return NextResponse.json({ error: "Ongeldige intakegegevens" }, { status: 400 });
  }
  const append = body.appendPhotos;
  if (append !== undefined && ((append !== "photos" && append !== "moodboardPhotos") || !Array.isArray(patch?.[append]))) {
    return NextResponse.json({ error: "Ongeldige foto’s" }, { status: 400 });
  }
  const removal = body.removeItem;
  const lists = ["bruidsteam", "venueRooms", "materialChecklist", "vendorAccessTimes", "ritten", "setlistSongs", "photos", "moodboardPhotos", "shotlistCategories", "menuSections"];
  if (removal !== undefined && (!removal || !lists.includes(removal.field) || typeof removal.id !== "string" ||
      (["shotlistCategories", "menuSections"].includes(removal.field) && typeof removal.parentId !== "string"))) {
    return NextResponse.json({ error: "Ongeldig item" }, { status: 400 });
  }
  const updated = await prisma.$transaction(async tx => {
    if (removal) {
      // Read under the same row lock as photo uploads to retain concurrent additions.
      await tx.$queryRaw`SELECT id FROM wedding_vendors WHERE id = ${wvId} FOR UPDATE`;
      const booking = await tx.weddingVendor.findUniqueOrThrow({ where: { id: wvId } });
      const fields = booking.intakeData;
      if (!fields || typeof fields !== "object" || Array.isArray(fields)) return booking;
      const rows = fields[removal.field];
      if (!Array.isArray(rows)) return booking;
      const keep = (row: Prisma.JsonValue) => !row || typeof row !== "object" || Array.isArray(row) || row.id !== removal.id;
      const child = removal.field === "shotlistCategories" ? "shots" : removal.field === "menuSections" ? "courses" : null;
      const next = child ? rows.map(row => {
        if (!row || typeof row !== "object" || Array.isArray(row) || row.id !== removal.parentId) return row;
        const children = row[child];
        return Array.isArray(children) ? { ...row, [child]: children.filter(keep) } : row;
      }) : rows.filter(keep);
      return tx.weddingVendor.update({ where: { id: wvId }, data: {
        intakeData: { ...fields, [removal.field]: next } as Prisma.InputJsonValue,
      } });
    }
    if (append === "photos" || append === "moodboardPhotos") {
      // Serialize additions to the same album across the wedding team.
      await tx.$queryRaw`SELECT id FROM wedding_vendors WHERE id = ${wvId} FOR UPDATE`;
      const booking = await tx.weddingVendor.findUniqueOrThrow({ where: { id: wvId }, select: { intakeData: true } });
      const previous = booking.intakeData;
      const fields = previous && typeof previous === "object" && !Array.isArray(previous) ? previous : {};
      const photos = Array.isArray(fields[append]) ? fields[append] : [];
      const ids = new Set(photos.flatMap(photo => photo && typeof photo === "object" && !Array.isArray(photo) ? [photo.id] : []));
      const added = (patch[append] as Array<{ id: string }>).filter(photo => photo?.id && !ids.has(photo.id));
      return tx.weddingVendor.update({
        where: { id: wvId },
        data: { intakeData: { ...fields, ...patch, [append]: [...photos, ...added] } as Prisma.InputJsonValue },
      });
    }
    if (patch !== undefined) {
      // Bewerken vanuit verschillende modules mag de andere intakevelden niet overschrijven.
      await tx.$executeRaw`
        UPDATE wedding_vendors
        SET "intakeData" = (CASE WHEN jsonb_typeof("intakeData") = 'object'
          THEN "intakeData" ELSE '{}'::jsonb END) || ${JSON.stringify(patch)}::jsonb
        WHERE id = ${wvId}
      `;
      return tx.weddingVendor.findUniqueOrThrow({ where: { id: wvId } });
    }
    return tx.weddingVendor.update({ where: { id: wvId }, data: { intakeData: body.intakeData } });
  });

  await syncIntakeTasks(wvId);

  return NextResponse.json({ booking: updated });
}

export const PATCH = withErrorLogging(PATCHHandler);
