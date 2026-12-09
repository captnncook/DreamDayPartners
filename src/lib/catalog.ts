import { fixtureVendorFilter } from "@/lib/fixture-vendors";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { getDownloadUrl } from "@/lib/r2";

const VENDOR_LIST_SELECT = {
  id: true,
  name: true,
  category: true,
  description: true,
  isPremium: true,
  coverPhoto: true,
  emblemPhoto: true,
  photos: true,
  userId: true,
  city: true,
  latitude: true,
  longitude: true,
  priceFrom: true,
  specializations: true,
  avgResponseMinutes: true,
} satisfies Prisma.VendorSelect;

const PAGE_SIZE = 60;

export function catalogFilter(category: string | null, event: string | null, search: string | null) {
  return {
    ...fixtureVendorFilter(),
    archivedAt: null, // gearchiveerde (vertrokken) leveranciers niet tonen
    ...(category ? { category } : {}),
    ...(event ? { eventAppearances: { some: { eventId: event } } } : {}),
    ...(search
      ? {
          OR: [
            { name: { contains: search, mode: "insensitive" as const } },
            { description: { contains: search, mode: "insensitive" as const } },
            { city: { contains: search, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };
}

export async function listCatalogVendors(where: Prisma.VendorWhereInput, page: number) {
  // Bewust géén contactPerson/email/phone/website in de lijst-response:
  // dit endpoint is publiek en zou anders in bulk (60 per pagina) de complete
  // contactdatabase van leveranciers lekken naar scrapers. Contactgegevens
  // staan alleen in de detail-API, één leverancier per request.
  const select = VENDOR_LIST_SELECT;

  const user = await getSession();
  const [vendors, total] = await Promise.all([
    prisma.vendor.findMany({
      where, select, orderBy: [{ isPremium: "desc" }, { name: "asc" }, { id: "asc" }],
      skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE,
    }),
    prisma.vendor.count({ where }),
  ]);

  // Generate signed URLs for cover photos
  const vendorsWithCover = await Promise.all(
    vendors.map(async ({ userId, coverPhoto, emblemPhoto, photos, ...vendor }) => {
      const photo = coverPhoto || photos[0] || emblemPhoto;
      return {
        ...vendor,
        canChat: Boolean(userId && userId !== user?.id),
        coverPhotoUrl: photo ? await getDownloadUrl(photo, 86400).catch(() => null) : null,
      };
    }),
  );

  return { vendors: vendorsWithCover, total, page, pageSize: PAGE_SIZE };
}
