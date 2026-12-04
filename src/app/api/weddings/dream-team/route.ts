import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { weddingAccessWhere } from "@/lib/wedding-access";
import { getDownloadUrl } from "@/lib/r2";
import { withErrorLogging } from "@/lib/apiErrorLogging";

async function GETHandler() {
  const user = await getSession();
  if (!user || user.role !== "couple") return NextResponse.json({ team: [] });

  const wedding = await prisma.wedding.findFirst({
    where: weddingAccessWhere(user, "team"),
    include: {
      vendors: {
        include: {
          vendor: { select: { id: true, name: true, category: true, emblemPhoto: true, coverPhoto: true, photos: true, description: true, priceFrom: true, priceTo: true, userId: true, archivedAt: true } },
        },
      },
    },
  });

  if (!wedding) return NextResponse.json({ weddingId: null, team: [] });

  // Group by category: keep only the first (primary) vendor per category
  const byCategory: Record<string, { vendorId: string; wvId: string; name: string; category: string; photoKey: string | null; description: string | null; priceFrom: number | null; priceTo: number | null; canChat: boolean }> = {};
  for (const wv of wedding.vendors) {
    const cat = wv.vendor.category;
    if (!byCategory[cat]) {
      byCategory[cat] = {
        vendorId: wv.vendor.id,
        wvId: wv.id,
        name: wv.vendor.name,
        category: cat,
        photoKey: wv.vendor.coverPhoto || wv.vendor.photos[0] || wv.vendor.emblemPhoto,
        description: wv.vendor.description,
        priceFrom: wv.vendor.priceFrom,
        priceTo: wv.vendor.priceTo,
        canChat: Boolean(wv.vendor.userId && !wv.vendor.archivedAt),
      };
    }
  }

  const entries = Object.values(byCategory);
  const team = await Promise.all(entries.map(async ({ photoKey, ...entry }) => ({
    ...entry,
    photo: photoKey ? await getDownloadUrl(photoKey, 3600).catch(() => null) : null,
  })));

  return NextResponse.json({ weddingId: wedding.id, team });
}

export const GET = withErrorLogging(GETHandler);
