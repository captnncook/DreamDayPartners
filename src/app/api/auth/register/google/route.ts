import { NextRequest, NextResponse } from "next/server";
import { withErrorLogging } from "@/lib/apiErrorLogging";
import { completeGoogleRegistration } from "@/lib/complete-pending-registration";
import { clearGoogleRegistration, getGoogleRegistration } from "@/lib/google-registration";
import { VENDOR_CATEGORY_VALUES } from "@/lib/registration-categories";
import { isSessionRequestAllowed } from "@/lib/session";

function dateIsValid(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

async function POSTImpl(req: NextRequest) {
  if (!isSessionRequestAllowed(req)) return NextResponse.json({ error: "Geen toegang" }, { status: 403 });
  const identity = await getGoogleRegistration();
  if (!identity) {
    return NextResponse.json({ error: "Je Google-aanmelding is verlopen. Log opnieuw in met Google." }, { status: 401 });
  }

  const body: unknown = await req.json().catch(() => null);
  const invalid = () => NextResponse.json({ error: "Controleer je registratiegegevens." }, { status: 400 });
  if (!body || typeof body !== "object" || !("type" in body) || !("data" in body)) return invalid();
  const { type, data } = body;
  if ((type !== "couple" && type !== "vendor") || !data || typeof data !== "object") return invalid();

  const fields = data as Record<string, unknown>;
  function field(key: string) {
    const value = fields[key];
    return typeof value === "string" ? value.trim().slice(0, 400) : "";
  }

  const partner1 = field("partner1");
  const date = field("date");
  const endDate = field("endDate");
  const category = field("category");
  const businessName = field("businessName");

  if (type === "couple" && (!partner1 || !dateIsValid(date) || (endDate && (!dateIsValid(endDate) || endDate < date)))) return invalid();
  if (type === "vendor" && (!businessName || !VENDOR_CATEGORY_VALUES.some(choice => choice === category))) return invalid();

  const result = await completeGoogleRegistration(type, {
    partner1, partner2: field("partner2"), date, endDate, venue: field("venue"), venueVendorId: field("venueVendorId"),
    locationCity: field("locationCity"), province: field("province"),
    businessName, category, contactPerson: field("contactPerson"), phone: field("phone"), website: field("website"), city: field("city"),
  }, identity);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 409 });

  await clearGoogleRegistration();
  return NextResponse.json({ redirect: result.redirect });
}

export const POST = withErrorLogging(POSTImpl);
