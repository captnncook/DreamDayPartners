import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { weddingAccessWhere, timelineVisibilityWhere } from "@/lib/wedding-access";
import { buildIcsCalendar, type IcsEvent } from "@/lib/ics";
import { withErrorLogging } from "@/lib/apiErrorLogging";

// Publieke, token-geauthenticeerde .ics-feed voor een draaiboek — bedoeld
// om te abonneren vanuit Google Calendar / Apple Kalender / Outlook.
// Geen sessie-cookie nodig: agenda-apps pollen server-naar-server.
async function GETHandler(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const token = req.nextUrl.searchParams.get("token");
  if (!token) return NextResponse.json({ error: "Token ontbreekt" }, { status: 401 });

  const user = await prisma.user.findFirst({ where: { calendarToken: token }, select: { id: true, role: true } });
  if (!user) return NextResponse.json({ error: "Ongeldig token" }, { status: 401 });

  const accessWhere = { id: id, ...weddingAccessWhere(user, "portal") };

  const wedding = await prisma.wedding.findFirst({ where: accessWhere, select: { id: true, title: true, date: true } });
  if (!wedding) return NextResponse.json({ error: "Geen toegang" }, { status: 403 });

  const draaiboeken = await prisma.draaiboek.findMany({
    where: { weddingId: id },
    include: { items: { where: await timelineVisibilityWhere(user, id), orderBy: { sortOrder: "asc" } } },
    orderBy: { createdAt: "asc" },
  });

  const events: IcsEvent[] = [];
  for (const d of draaiboeken) {
    const day = d.date ? new Date(d.date) : new Date(wedding.date);
    for (const item of d.items) {
      const [h, m] = item.startTime.split(":").map(Number);
      const start = new Date(day);
      start.setHours(h, m, 0, 0);
      events.push({
        uid: item.id,
        title: item.title,
        description: item.notes ?? item.description ?? null,
        location: item.location ?? null,
        start,
        durationMinutes: item.duration,
      });
    }
  }

  const ics = buildIcsCalendar(`Draaiboek: ${wedding.title}`, events);

  return new NextResponse(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `inline; filename="draaiboek.ics"`,
      "Cache-Control": "no-cache",
    },
  });
}

export const GET = withErrorLogging(GETHandler);
