import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { withErrorLogging } from "@/lib/apiErrorLogging";

async function GETImpl(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const vendor = await prisma.vendor.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      category: true,
      contactPerson: true,
      email: true,
      phone: true,
      website: true,
      bookingUrl: true,
      reviewLinkUrl: true,
      description: true,
      isPremium: true,
      coverPhoto: true,
      photos: true,
      city: true,
      latitude: true,
      longitude: true,
      userId: true,
      priceFrom: true,
      priceTo: true,
      priceUnit: true,
      averageWeddingPrice: true,
      specializations: true,
      busyDates: true,
      ceremonyMinGuests: true,
      ceremonyMaxGuests: true,
      receptionMinGuests: true,
      receptionMaxGuests: true,
      dinnerMinGuests: true,
      dinnerMaxGuests: true,
      partyMinGuests: true,
      partyMaxGuests: true,
      hotelRooms: true,
      closingTime: true,
      soundLimit: true,
      setupTime: true,
      teardownTime: true,
      badWeatherPlan: true,
      outdoorSoundRule: true,
      isOfficialCeremonyLocation: true,
      outdoorCeremonyPossible: true,
      accessibility: true,
      venueFacilities: true,
      cateringOptions: true,
      barOptions: true,
      environment: true,
      venueRooms: { orderBy: { order: "asc" } },
      archivedAt: true,
      profileDetails: true,
    },
  });

  if (!vendor || vendor.archivedAt) return NextResponse.json({ error: "Niet gevonden" }, { status: 404 });

  // Tel een profielweergave, maar niet wanneer de eigenaar zijn eigen profiel bekijkt/bewerkt.
  const viewer = await getSession();
  if (!viewer || viewer.id !== vendor.userId) {
    prisma.vendor.update({ where: { id }, data: { viewCount: { increment: 1 } } }).catch(() => {});
  }

  return NextResponse.json({ vendor });
}

async function PATCHImpl(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

  const { id } = await params;
  const vendor = await prisma.vendor.findUnique({ where: { id } });
  if (!vendor) return NextResponse.json({ error: "Niet gevonden" }, { status: 404 });

  // Only the vendor's linked user or admin can edit
  if (vendor.userId !== user.id && user.role !== "admin") {
    return NextResponse.json({ error: "Geen toegang" }, { status: 403 });
  }

  const body = await req.json();
  const {
    description, city, contactPerson, phone, website, reviewLinkUrl, priceFrom, priceTo, priceUnit, specializations,
    averageWeddingPrice,
    ceremonyMinGuests, ceremonyMaxGuests, receptionMinGuests, receptionMaxGuests,
    dinnerMinGuests, dinnerMaxGuests, partyMinGuests, partyMaxGuests, hotelRooms,
    closingTime, soundLimit, setupTime, teardownTime, badWeatherPlan, outdoorSoundRule, isOfficialCeremonyLocation, outdoorCeremonyPossible,
    accessibility, venueFacilities, cateringOptions, barOptions, environment,
    profileDetails,
  } = body;

  let bookingUrl: string | null | undefined;
  if (body.bookingUrl !== undefined) {
    const input = body.bookingUrl;
    if (input === null || (typeof input === "string" && !input.trim())) bookingUrl = null;
    else {
      try {
        if (typeof input !== "string" || input.length > 2048) throw new Error();
        const url = new URL(input.trim());
        if (url.protocol !== "https:" || url.username || url.password) throw new Error();
        bookingUrl = url.href;
      } catch {
        return NextResponse.json({ error: "Vul een geldige https-link naar je afsprakenpagina in." }, { status: 400 });
      }
    }
  }

  const toIntOrNull = (v: unknown) => (v === undefined ? undefined : v === null || v === "" ? null : Number(v));

  let geoData: { latitude?: number; longitude?: number } = {};
  const needsGeo = city !== undefined && city.trim() && (city !== vendor.city || !vendor.latitude);
  if (needsGeo) {
    try {
      const geoRes = await fetch(
        `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(city + ", Nederland")}&format=json&limit=1`,
        { headers: { "User-Agent": "DreamDayPartners/1.0 (info@dreamdaypartners.nl)" } }
      );
      const geoJson = await geoRes.json();
      if (geoJson[0]) {
        geoData = { latitude: parseFloat(geoJson[0].lat), longitude: parseFloat(geoJson[0].lon) };
      }
    } catch {
      // geocoding is best-effort
    }
  }

  const updated = await prisma.vendor.update({
    where: { id },
    data: {
      ...(description !== undefined ? { description } : {}),
      ...(city !== undefined ? { city } : {}),
      ...(contactPerson !== undefined ? { contactPerson } : {}),
      ...(phone !== undefined ? { phone } : {}),
      bookingUrl,
      ...(website !== undefined ? { website } : {}),
      ...(reviewLinkUrl !== undefined ? { reviewLinkUrl: reviewLinkUrl || null } : {}),
      ...(priceFrom !== undefined ? { priceFrom: priceFrom ? Number(priceFrom) : null } : {}),
      ...(priceTo !== undefined ? { priceTo: priceTo ? Number(priceTo) : null } : {}),
      ...(priceUnit !== undefined ? { priceUnit: priceUnit || null } : {}),
      ...(specializations !== undefined ? { specializations } : {}),
      ...(averageWeddingPrice !== undefined ? { averageWeddingPrice: toIntOrNull(averageWeddingPrice) } : {}),
      ...(ceremonyMinGuests !== undefined ? { ceremonyMinGuests: toIntOrNull(ceremonyMinGuests) } : {}),
      ...(ceremonyMaxGuests !== undefined ? { ceremonyMaxGuests: toIntOrNull(ceremonyMaxGuests) } : {}),
      ...(receptionMinGuests !== undefined ? { receptionMinGuests: toIntOrNull(receptionMinGuests) } : {}),
      ...(receptionMaxGuests !== undefined ? { receptionMaxGuests: toIntOrNull(receptionMaxGuests) } : {}),
      ...(dinnerMinGuests !== undefined ? { dinnerMinGuests: toIntOrNull(dinnerMinGuests) } : {}),
      ...(dinnerMaxGuests !== undefined ? { dinnerMaxGuests: toIntOrNull(dinnerMaxGuests) } : {}),
      ...(partyMinGuests !== undefined ? { partyMinGuests: toIntOrNull(partyMinGuests) } : {}),
      ...(partyMaxGuests !== undefined ? { partyMaxGuests: toIntOrNull(partyMaxGuests) } : {}),
      ...(hotelRooms !== undefined ? { hotelRooms: toIntOrNull(hotelRooms) } : {}),
      ...(closingTime !== undefined ? { closingTime: closingTime || null } : {}),
      ...(soundLimit !== undefined ? { soundLimit: soundLimit || null } : {}),
      ...(setupTime !== undefined ? { setupTime: setupTime || null } : {}),
      ...(teardownTime !== undefined ? { teardownTime: teardownTime || null } : {}),
      ...(badWeatherPlan !== undefined ? { badWeatherPlan: badWeatherPlan || null } : {}),
      ...(outdoorSoundRule !== undefined ? { outdoorSoundRule: outdoorSoundRule || null } : {}),
      ...(isOfficialCeremonyLocation !== undefined ? { isOfficialCeremonyLocation: Boolean(isOfficialCeremonyLocation) } : {}),
      ...(outdoorCeremonyPossible !== undefined ? { outdoorCeremonyPossible: Boolean(outdoorCeremonyPossible) } : {}),
      ...(accessibility !== undefined ? { accessibility } : {}),
      ...(venueFacilities !== undefined ? { venueFacilities } : {}),
      ...(cateringOptions !== undefined ? { cateringOptions } : {}),
      ...(barOptions !== undefined ? { barOptions } : {}),
      ...(environment !== undefined ? { environment } : {}),
      ...(profileDetails !== undefined ? { profileDetails } : {}),
      ...geoData,
    },
  });

  return NextResponse.json({ vendor: updated });
}

export const GET = withErrorLogging(GETImpl);
export const PATCH = withErrorLogging(PATCHImpl);
