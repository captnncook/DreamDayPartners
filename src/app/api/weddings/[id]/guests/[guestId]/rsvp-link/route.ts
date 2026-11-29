import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { guestWeddingWhere } from "@/lib/wedding-guests";
import { withErrorLogging } from "@/lib/apiErrorLogging";

async function GETHandler(_req: NextRequest, { params }: { params: Promise<{ id: string; guestId: string }> }) {
  const user = await getSession();
  if (!user) return Response.json({ error: "Niet ingelogd" }, { status: 401 });
  const { id, guestId } = await params;
  const guest = await prisma.guest.findFirst({
    where: { id: guestId, weddingId: id, wedding: guestWeddingWhere(user, "write") },
    select: { rsvpToken: true },
  });
  if (!guest) return Response.json({ error: "Niet gevonden" }, { status: 404 });
  return Response.json({ path: `/rsvp/${guest.rsvpToken}` }, { headers: { "Cache-Control": "private, no-store" } });
}

export const GET = withErrorLogging(GETHandler);
