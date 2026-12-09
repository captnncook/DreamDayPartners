import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession, isSessionRequestAllowed } from "@/lib/session";
import { publicUserSelect } from "@/lib/public-user";
import { canAccessWedding, weddingAccessWhere } from "@/lib/wedding-access";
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

  // Oudere clients kunnen hun opgeslagen plaats en provincie nog bijwerken.
  const locationUpdate = {
    ...(body.locationCity !== undefined && { locationCity: body.locationCity || null }),
    ...(body.province !== undefined && { province: body.province || null }),
  };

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
