import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { canAccessGuests, guestWeddingWhere } from "@/lib/wedding-guests";
import { withErrorLogging } from "@/lib/apiErrorLogging";

function csvCell(value: string | null) {
  const text = value ?? "";
  const safe = /^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(text) ? "'" + text : text;
  return '"' + safe.replaceAll('"', '""') + '"';
}

async function GETHandler(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSession();
  if (!user) return Response.json({ error: "Niet ingelogd" }, { status: 401 });
  const { id } = await params;
  if (!(await canAccessGuests(user, id, "export"))) return Response.json({ error: "Niet gevonden" }, { status: 404 });

  const guests = await prisma.guest.findMany({
    where: { weddingId: id, wedding: guestWeddingWhere(user, "export") },
    select: { name: true, rsvpStatus: true, side: true, dietary: true, allergies: true },
    orderBy: { name: "asc" },
  });
  const rows = guests.map((guest) => [guest.name, guest.rsvpStatus, guest.side, guest.dietary, guest.allergies].map(csvCell).join(","));
  return new Response(["Naam,Status,Kant,Dieetwens,Allergie", ...rows].join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="gastenlijst.csv"',
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export const GET = withErrorLogging(GETHandler);
