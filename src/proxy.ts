import { NextRequest, NextResponse } from "next/server";
import { isHiddenFixtureVendor } from "@/lib/fixture-vendors";

// Rate limiting voor de publieke catalogus-API tegen scrapers.
// Sliding window per IP, in-memory (volstaat op één instance; bij horizontaal
// schalen vervangen door een gedeelde store zoals Redis).

const WINDOW_MS = 60_000;
const MAX_REQUESTS = 60; // ruim voldoende voor normaal bladeren/zoeken

const hits = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const windowStart = now - WINDOW_MS;
  const timestamps = (hits.get(ip) ?? []).filter((t) => t > windowStart);
  timestamps.push(now);
  hits.set(ip, timestamps);

  // Opruimen zodat de map niet oneindig groeit
  if (hits.size > 10_000) {
    for (const [key, value] of hits) {
      if (value.every((t) => t <= windowStart)) hits.delete(key);
    }
  }

  return timestamps.length > MAX_REQUESTS;
}

export default function proxy(req: NextRequest) {
  const isCatalogPage = req.nextUrl.pathname.startsWith("/leveranciers");
  const vendorId = isCatalogPage ? undefined : req.nextUrl.pathname.split("/")[3];
  if (vendorId) {
    try {
      if (isHiddenFixtureVendor(decodeURIComponent(vendorId))) {
        return NextResponse.json({ error: "Leverancier niet gevonden" }, { status: 404 });
      }
    } catch {
      return NextResponse.json({ error: "Ongeldig adres" }, { status: 400 });
    }
  }

  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    req.headers.get("x-real-ip") ??
    "unknown";

  // Server-rendered catalog pages expose the same listings as the public API.
  if (isRateLimited(`${isCatalogPage ? "page" : "api"}:${ip}`)) {
    return NextResponse.json(
      { error: "Te veel verzoeken. Probeer het over een minuut opnieuw." },
      { status: 429, headers: { "Retry-After": "60" } }
    );
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/api/catalogus/:path*", "/leveranciers", "/leveranciers/:id"],
};
