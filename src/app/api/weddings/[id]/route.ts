import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession, isSessionRequestAllowed } from "@/lib/session";
import { publicUserSelect } from "@/lib/public-user";
import { canAccessWedding, weddingAccessWhere } from "@/lib/wedding-access";
import { geocodeCity } from "@/lib/geocode";
import { withErrorLogging } from "@/lib/apiErrorLogging";

async function GETHandler(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

  const { id } = await params;
  const teamContacts = { ...publicUserSelect, email: true } as const;
  const details = { id: true, title: true, date: true, endDate: true, venue: true } as const;
  const wedding = await prisma.wedding.findFirst({
    where: { id, ...weddingAccessWhere(user, "portal") },
    select: user.role === "vendor" ? details : {
      ...details,
      status: true,
      owner: { select: teamContacts },
      teamMembers: { select: { role: true, user: { select: teamContacts } } },
    },
  });

  if (!wedding) return NextResponse.json({ error: "Niet gevonden" }, { status: 404 });

  return NextResponse.json({ wedding });
}

async function PUTHandler(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

  const { id } = await params;
  if (!(await canAccessWedding(user, id, "team"))) return Response.json({ error: "Niet gevonden" }, { status: 404 });
  if (!isSessionRequestAllowed(req)) return Response.json({ error: "Geen toegang" }, { status: 403 });
  const body = await req.json();

  // Als de plaats van het bruidspaar wijzigt, opnieuw geocoderen zodat we
  // leveranciers bij hen in de buurt kunnen tonen in de catalogus.
  let locationUpdate: { locationCity?: string | null; province?: string | null; latitude?: number | null; longitude?: number | null } = {};
  if (body.locationCity !== undefined || body.province !== undefined) {
    const current = await prisma.wedding.findUnique({ where: { id }, select: { locationCity: true } });
    const nextCity: string | null = body.locationCity !== undefined ? (body.locationCity || null) : (current?.locationCity ?? null);
    locationUpdate = {
      ...(body.locationCity !== undefined && { locationCity: nextCity }),
      ...(body.province !== undefined && { province: body.province || null }),
    };
    if (body.locationCity !== undefined && nextCity && nextCity !== current?.locationCity) {
      const geo = await geocodeCity(nextCity);
      locationUpdate.latitude = geo.latitude ?? null;
      locationUpdate.longitude = geo.longitude ?? null;
    } else if (body.locationCity !== undefined && !nextCity) {
      locationUpdate.latitude = null;
      locationUpdate.longitude = null;
    }
  }

  const wedding = await prisma.wedding.update({
    where: { id, AND: [weddingAccessWhere(user, "team")] },
    data: {
      title: body.title,
      date: body.date ? new Date(body.date) : undefined,
      ...(body.endDate !== undefined && { endDate: body.endDate ? new Date(body.endDate) : null }),
      venue: body.venue,
      status: body.status,
      notes: body.notes,
      ...locationUpdate,
    },
    select: { id: true, title: true, date: true, endDate: true, venue: true, status: true, notes: true, locationCity: true, province: true },
  });

  return NextResponse.json({ wedding });
}

export const GET = withErrorLogging(GETHandler);
export const PUT = withErrorLogging(PUTHandler);
