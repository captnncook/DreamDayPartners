import { catalogFilter, listCatalogVendors } from "@/lib/catalog";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { geocodeCity } from "@/lib/geocode";
import { withErrorLogging } from "@/lib/apiErrorLogging";

async function GETImpl(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const category = searchParams.get("category");
  const search = searchParams.get("search");
  const event = searchParams.get("evenement");
  const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10) || 1);
  const all = searchParams.get("all") === "1";

  const where = catalogFilter(category, event, search);

  // Kaartweergave: alle matches over alle pagina's heen tonen, niet slechts
  // de huidige pagina. Lichte payload (geen foto's/omschrijving) omdat dit
  // in één keer honderden/duizenden leveranciers kan zijn.
  if (all) {
    const allVendors = await prisma.vendor.findMany({
      where: { ...where, isPremium: true, latitude: { not: null }, longitude: { not: null } },
      select: { id: true, name: true, category: true, city: true, latitude: true, longitude: true, isPremium: true },
      orderBy: [{ isPremium: "desc" }, { name: "asc" }],
    });
    return NextResponse.json({ vendors: allVendors, total: allVendors.length });
  }

  return NextResponse.json(await listCatalogVendors(where, page));
}

// Admin-only: nieuwe leverancier toevoegen aan de catalogus
async function POSTImpl(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });
  if (user.role !== "admin") return NextResponse.json({ error: "Alleen admins kunnen leveranciers toevoegen" }, { status: 403 });

  const body = await req.json();
  const { name, category, contactPerson, email, phone, website, city, description, isPremium } = body;

  if (!name || !category) {
    return NextResponse.json({ error: "Naam en categorie zijn verplicht" }, { status: 400 });
  }

  const geo = await geocodeCity(city);

  const vendor = await prisma.vendor.create({
    data: {
      name,
      category,
      contactPerson: contactPerson || null,
      email: email || null,
      phone: phone || null,
      website: website || null,
      city: city || null,
      description: description || null,
      isPremium: Boolean(isPremium),
      ...(geo.latitude != null ? { latitude: geo.latitude, longitude: geo.longitude } : {}),
    },
  });

  return NextResponse.json({ vendor }, { status: 201 });
}

export const GET = withErrorLogging(GETImpl);
export const POST = withErrorLogging(POSTImpl);
