import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { authorizeWeddingVendor, canGrantVendorPortalAccess } from "@/lib/vendorAuth";
import { syncIntakeTasks } from "@/lib/intakeTasks";
import { bookingGuestData } from "@/lib/wedding-guests";
import { documentReadWhere } from "@/lib/wedding-documents";
import { withErrorLogging } from "@/lib/apiErrorLogging";

type Params = { params: Promise<{ id: string; wvId: string }> };

async function GETHandler(_req: NextRequest, { params }: Params) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

  const { id: weddingId, wvId } = await params;
  const auth = await authorizeWeddingVendor(user, wvId, weddingId, "read");
  if (!auth.ok) return auth.response;

  const wv = await prisma.weddingVendor.findUnique({
    where: { id: wvId },
    include: {
      vendor: true,
      deliverables: { orderBy: { createdAt: "asc" } },
      documents: { where: documentReadWhere(user), orderBy: { createdAt: "desc" } },
      draaiboekItems: { orderBy: { startTime: "asc" } },
      tasks: { orderBy: { dueDate: "asc" } },
    },
  });

  // Also fetch public draaiboek items for this wedding (visible to all vendors)
  const publicItems = await prisma.draaiboekItem.findMany({
    where: {
      isPublic: true,
      draaiboek: { weddingId },
    },
    orderBy: { startTime: "asc" },
  });

  // Merge: vendor-specific items + public items (deduplicate by id)
  const vendorItemIds = new Set((wv?.draaiboekItems ?? []).map(i => i.id));
  const mergedItems = [
    ...(wv?.draaiboekItems ?? []),
    ...publicItems.filter(i => !vendorItemIds.has(i.id)),
  ].sort((a, b) => a.startTime.localeCompare(b.startTime));

  const guestData = await bookingGuestData(user, weddingId, wvId);

  // Venue-gegevens (water/koeling/toegangstijd/weerplan) eenmalig invullen
  // vanuit de gekoppelde trouwlocatie, zodat andere leveranciers dit niet
  // los hoeven na te vragen — zelfde mechanisme als de losse /vendors/[wvId]
  // paginaroute, hier ook toegepast omdat dit de route is die het inline
  // dashboard op de hoofd-bruiloftspagina daadwerkelijk gebruikt.
  if (wv && wv.vendor.category !== "trouwlocatie") {
    const venueBooking = await prisma.weddingVendor.findFirst({
      where: { weddingId, vendor: { category: "trouwlocatie" } },
      include: { vendor: { select: { venueFacilities: true, setupTime: true, teardownTime: true, badWeatherPlan: true } } },
    });
    if (venueBooking) {
      const venueOverrides = (venueBooking.intakeData ?? {}) as Record<string, unknown>;
      const venueSetupTime = (typeof venueOverrides.setupTimeOverride === "string" && venueOverrides.setupTimeOverride) || venueBooking.vendor.setupTime;
      const venueTeardownTime = (typeof venueOverrides.teardownTimeOverride === "string" && venueOverrides.teardownTimeOverride) || venueBooking.vendor.teardownTime;
      const currentIntake = (wv.intakeData ?? {}) as Record<string, unknown>;
      const autoFill: Record<string, unknown> = {};
      if (venueBooking.vendor.venueFacilities.includes("Water aanwezig") && !currentIntake["water-venue"]) autoFill["water-venue"] = true;
      if (venueBooking.vendor.venueFacilities.includes("Koeling aanwezig") && !currentIntake["koeling-venue"]) autoFill["koeling-venue"] = true;
      if (venueSetupTime && !currentIntake["toegang-venue"]) autoFill["toegang-venue"] = venueSetupTime;
      if (venueTeardownTime && !currentIntake["afbouw-venue"]) autoFill["afbouw-venue"] = venueTeardownTime;
      if (venueBooking.vendor.badWeatherPlan && !currentIntake["weerplan-venue"]) autoFill["weerplan-venue"] = venueBooking.vendor.badWeatherPlan;

      if (Object.keys(autoFill).length > 0) {
        const merged = { ...currentIntake, ...autoFill };
        await prisma.weddingVendor.update({ where: { id: wvId }, data: { intakeData: merged as Prisma.InputJsonValue } });
        wv.intakeData = merged as Prisma.JsonValue;
        await syncIntakeTasks(wvId);
      }
    }
  }

  return NextResponse.json({
    booking: { ...wv, draaiboekItems: mergedItems },
    ...guestData,
  });
}

async function PATCHHandler(req: NextRequest, { params }: Params) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

  const { id: weddingId, wvId } = await params;
  const auth = await authorizeWeddingVendor(user, wvId, weddingId, "collaborate");
  if (!auth.ok) return auth.response;

  const body = await req.json();

  // Status wijzigen blijft aan het team van de bruiloft voorbehouden.
  if (body.status !== undefined) {
    const management = await authorizeWeddingVendor(user, wvId, weddingId, "manage");
    if (!management.ok) return management.response;
  }
  if (body.portalAccess !== undefined && (user.role === "vendor" || typeof body.portalAccess !== "boolean")) {
    return NextResponse.json({ error: "Geen toegang" }, { status: 403 });
  }

  if (body.portalAccess === true && !auth.wv.portalAccess && !(await canGrantVendorPortalAccess(auth.wv.vendorId))) {
    return NextResponse.json({ error: "De leverancier heeft het maximum aantal bruiloften bereikt." }, { status: 403 });
  }
  if (user.role === "vendor" && body.specificDate !== undefined) {
    return NextResponse.json({ error: "Geen toegang" }, { status: 403 });
  }

  // Betaalbedragen: ContractPayment.tsx staat dit UI-zijdig expliciet toe aan
  // vendor/couple/planner (canEdit = isPlanner || isVendor || isCouple) —
  // deze check moet daarmee in de pas lopen, anders faalt de leverancier of
  // het bruidspaar hier stil op een 403 zonder dat de UI dat meldt.
  const isAmountPatch =
    body.depositAmount !== undefined ||
    body.depositDue !== undefined ||
    body.finalAmount !== undefined ||
    body.finalDue !== undefined;

  if (isAmountPatch && !["admin", "planner", "team_member", "vendor", "couple"].includes(user.role)) {
    return NextResponse.json({ error: "Geen toegang" }, { status: 403 });
  }

  // Welke intake/logistics-velden de leverancier graag ingevuld ziet: alleen
  // de leverancier zelf bepaalt dat voor de eigen boeking.
  if (body.requiredIntakeKeys !== undefined && user.role !== "vendor") {
    return NextResponse.json({ error: "Geen toegang" }, { status: 403 });
  }

  const updated = await prisma.weddingVendor.update({
    where: { id: wvId, weddingId, ...(user.role === "vendor" ? { portalAccess: true, vendor: { userId: user.id } } : {}) },
    data: {
      ...(body.status !== undefined && { status: body.status }),
      ...(body.portalAccess !== undefined && { portalAccess: body.portalAccess }),
      ...(body.notes !== undefined && { notes: body.notes }),
      ...(body.specificDate !== undefined && { specificDate: body.specificDate ? new Date(body.specificDate) : null }),
      ...(body.depositAmount !== undefined && { depositAmount: body.depositAmount }),
      ...(body.depositDue !== undefined && { depositDue: body.depositDue ? new Date(body.depositDue) : null }),
      ...(body.depositPaid !== undefined && { depositPaid: body.depositPaid }),
      ...(body.finalAmount !== undefined && { finalAmount: body.finalAmount }),
      ...(body.finalDue !== undefined && { finalDue: body.finalDue ? new Date(body.finalDue) : null }),
      ...(body.finalPaid !== undefined && { finalPaid: body.finalPaid }),
      ...(body.requiredIntakeKeys !== undefined && { requiredIntakeKeys: body.requiredIntakeKeys }),
    },
    include: { vendor: true },
  });

  if (body.requiredIntakeKeys !== undefined) {
    await syncIntakeTasks(wvId);
  }

  return NextResponse.json({ booking: updated });
}

async function DELETEHandler(_req: NextRequest, { params }: Params) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

  if (!["admin", "planner", "team_member"].includes(user.role)) {
    return NextResponse.json({ error: "Geen toegang" }, { status: 403 });
  }

  const { id: weddingId, wvId } = await params;
  const auth = await authorizeWeddingVendor(user, wvId, weddingId, "manage");
  if (!auth.ok) return auth.response;

  await prisma.weddingVendor.delete({ where: { id: wvId } });
  return NextResponse.json({ ok: true });
}

export const GET = withErrorLogging(GETHandler);
export const PATCH = withErrorLogging(PATCHHandler);
export const DELETE = withErrorLogging(DELETEHandler);
