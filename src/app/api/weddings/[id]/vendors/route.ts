import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { canAccessWedding } from "@/lib/wedding-access";
import { getDownloadUrl } from "@/lib/r2";
import { withErrorLogging } from "@/lib/apiErrorLogging";

async function GETHandler(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

  const { id } = await params;

  if (!(await canAccessWedding(user, id, "portal"))) return NextResponse.json({ error: "Niet gevonden" }, { status: 404 });

  const vendors = await prisma.weddingVendor.findMany({
    where: { weddingId: id, ...(user.role === "vendor" ? { portalAccess: true } : {}) },
    include: { vendor: true },
    orderBy: { createdAt: "asc" },
  });

  // Schildfoto (zelfde bron als Dream Team) meesturen als gesigned URL.
  const vendorsWithPhoto = await Promise.all(
    vendors.map(async (wv) => {
      const photoKey = wv.vendor.emblemPhoto ?? wv.vendor.coverPhoto ?? null;
      const photoUrl = photoKey ? await getDownloadUrl(photoKey, 3600).catch(() => null) : null;
      if (user.role === "vendor" && wv.vendor.userId !== user.id) {
        const { id, name, category, contactPerson, email, phone, userId } = wv.vendor;
        return { id: wv.id, status: wv.status, portalAccess: wv.portalAccess, vendor: { id, name, category, contactPerson, email, phone, userId, photoUrl } };
      }
      return { ...wv, vendor: { ...wv.vendor, photoUrl } };
    })
  );

  return NextResponse.json({ vendors: vendorsWithPhoto });
}

async function POSTHandler(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

  const { id } = await params;

  if (!(await canAccessWedding(user, id, "team"))) return NextResponse.json({ error: "Niet gevonden" }, { status: 404 });

  const { vendorId, notes, specificDate } = await req.json();

  if (typeof vendorId !== "string" || !vendorId) return NextResponse.json({ error: "Leverancier vereist" }, { status: 400 });
  const existing = await prisma.weddingVendor.findFirst({ where: { weddingId: id, vendorId } });
  if (existing) return NextResponse.json({ error: "Al gekoppeld" }, { status: 409 });

  // Maak een uitnodiging die de leverancier kan accepteren of afwijzen.
  const wv = await prisma.weddingVendor.create({
    data: { weddingId: id, vendorId, notes: notes ?? null, status: "invited", specificDate: specificDate ? new Date(specificDate) : null },
    include: { vendor: true },
  });

  // Stuur de gekoppelde leverancier-account een melding.
  if (wv.vendor.userId) {
    const wedding = await prisma.wedding.findUnique({ where: { id }, select: { title: true } });
    await prisma.notification.create({
      data: {
        userId: wv.vendor.userId,
        weddingId: id,
        type: "vendor_invite",
        content: `Je bent uitgenodigd voor het Dream Team van "${wedding?.title ?? "een bruiloft"}".`,
        relatedType: "weddingVendor",
        relatedId: wv.id,
      },
    });
  }

  return NextResponse.json({ vendor: wv }, { status: 201 });
}

export const GET = withErrorLogging(GETHandler);
export const POST = withErrorLogging(POSTHandler);
