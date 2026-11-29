import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { canAccessWedding } from "@/lib/wedding-access";
import { withErrorLogging } from "@/lib/apiErrorLogging";

async function POSTHandler(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

  const { id } = await params;
  if (!(await canAccessWedding(user, id, "team"))) return Response.json({ error: "Niet gevonden" }, { status: 404 });
  const { type = "internal", subject, vendorId } = await req.json();

  if (!["internal", "couple", "vendor"].includes(type)) return Response.json({ error: "Ongeldig gesprekstype" }, { status: 400 });
  if (type === "vendor" && (typeof vendorId !== "string" || !(await prisma.weddingVendor.findFirst({
    where: { weddingId: id, vendorId, portalAccess: true }, select: { id: true },
  })))) return Response.json({ error: "Niet gevonden" }, { status: 404 });

  const thread = await prisma.messageThread.create({
    // vendorId ontbrak hier voorheen volledig: een thread van het type
    // "vendor" kreeg nooit een vendorId, waardoor die leverancier het
    // gesprek nooit te zien kreeg (de GET-filter voor leveranciers matcht
    // expliciet op vendorId) en het gesprek voor het bruidspaar zelf na een
    // herlaad ook verdween (zie de gecorrigeerde filter in page.tsx).
    data: { weddingId: id, type, subject: subject || null, vendorId: type === "vendor" ? (vendorId ?? null) : null },
    include: { messages: { include: { sender: { select: { id: true, name: true, role: true } } } } },
  });

  return NextResponse.json({ thread }, { status: 201 });
}

export const POST = withErrorLogging(POSTHandler);
