import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { withErrorLogging } from "@/lib/apiErrorLogging";

// GET /api/vendor/requests -> openstaande Dream Team-uitnodigingen voor de ingelogde leverancier
async function GETImpl() {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });
  if (user.role !== "vendor") return NextResponse.json({ requests: [] });

  const notices = await prisma.notification.findMany({
    where: { userId: user.id, type: "vendor_invite", relatedType: "weddingVendor" }, select: { relatedId: true },
  });
  const requests = await prisma.weddingVendor.findMany({
    where: {
      id: { in: notices.flatMap(({ relatedId }) => relatedId ? [relatedId] : []) },
      status: "invited",
      vendor: { userId: user.id },
    },
    include: { wedding: { select: { id: true, title: true, date: true, endDate: true } }, vendor: { select: { id: true, name: true, category: true } } },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ requests });
}

export const GET = withErrorLogging(GETImpl);
