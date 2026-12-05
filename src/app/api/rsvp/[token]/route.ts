import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { guestEmail, guestText } from "@/lib/guest-input";
import { prisma } from "@/lib/prisma";
import { confirmGuests } from "@/lib/guest-confirmations";
import { authRateLimit } from "@/lib/auth-rate-limit";
import { withErrorLogging } from "@/lib/apiErrorLogging";
import { logActivitySignal, getClientIp } from "@/lib/activitySignal";

const weddingSelect = { id: true, title: true, date: true, venue: true } as const;
const headers = { "Cache-Control": "private, no-store" };

async function inviteContext(token: string) {
  const guest = await prisma.guest.findUnique({
    where: { rsvpToken: token },
    select: { id: true, email: true, wedding: { select: weddingSelect } },
  });
  if (guest) return { guest, wedding: guest.wedding };
  const wedding = await prisma.wedding.findUnique({ where: { rsvpToken: token }, select: weddingSelect });
  return { guest: null, wedding };
}

async function GETImpl(_req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const { guest, wedding } = await inviteContext(token);
  if (!wedding) return NextResponse.json({ error: "Niet gevonden" }, { status: 404, headers });
  return NextResponse.json({ wedding, personal: !!guest }, { headers });
}

async function POSTImpl(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const body = await req.json().catch(() => null);
  const email = guestEmail(body?.email);
  const status = body?.rsvpStatus;
  const inputs: unknown[] = Array.isArray(body?.guests) ? body.guests : [];
  const kind = body?.kind ?? (inputs.length > 1 ? "group" : "single");
  const groupName = guestText(body?.groupName, 120);
  const lang = body?.lang === "en" ? "en" : "nl";
  const registrationKey = typeof body?.registrationKey === "string" && /^[a-f0-9-]{36}$/i.test(body.registrationKey) ? body.registrationKey : null;
  if ((!email && kind !== "group") || !["single", "family", "group"].includes(kind) ||
      (kind === "single" ? inputs.length !== 1 : inputs.length < 2 || !groupName) || !["confirmed", "declined"].includes(status) ||
      !inputs.length || inputs.length > 20) return NextResponse.json({ error: "Ongeldige reactie" }, { status: 400, headers });

  const guestList = inputs.flatMap((input) => {
    if (!input || typeof input !== "object" || !("name" in input)) return [];
    const name = guestText(input.name, 160);
    if (!name) return [];
    return [{
      name,
      email: kind === "group" ? guestEmail("email" in input ? input.email : null) : null,
      dietary: guestText("dietary" in input ? input.dietary : null, 1000),
      allergies: guestText("allergies" in input ? input.allergies : null, 1000),
      isChild: "isChild" in input && input.isChild === true,
    }];
  });
  if (guestList.length !== inputs.length) return NextResponse.json({ error: "Naam verplicht" }, { status: 400, headers });

  if (kind === "group" && guestList.some(entry => !entry.email)) {
    return NextResponse.json({ error: "Geef voor ieder groepslid een geldig e-mailadres op." }, { status: 400, headers });
  }
  const { guest, wedding } = await inviteContext(token);
  if (!wedding) return NextResponse.json({ error: "Niet gevonden" }, { status: 404, headers });
  const activityEmail = (kind === "group" ? guestList[0].email : email) ?? undefined;
  const limited = await authRateLimit(req, "rsvp", activityEmail);
  if (limited) return limited;
  if (guest) {
    if (kind !== "single" || guestList.length !== 1 || (guest.email && guest.email.toLowerCase() !== email)) {
      return NextResponse.json({ error: "Ongeldige reactie voor deze uitnodiging" }, { status: 400, headers });
    }
    const { dietary, allergies, isChild } = guestList[0];
    const result = await prisma.guest.updateMany({
      where: { id: guest.id, rsvpToken: token, weddingId: wedding.id },
      data: { rsvpStatus: status, dietary, allergies, isChild, email: guest.email ?? email },
    });
    if (!result.count) return NextResponse.json({ error: "Niet gevonden" }, { status: 404, headers });
  } else {
    const created = await prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM weddings WHERE id = ${wedding.id} FOR UPDATE`;
      if (registrationKey && await tx.guest.findFirst({ where: { weddingId: wedding.id, registrationKey }, select: { id: true } })) return false;
      const groupId = kind === "single" ? null : randomUUID();
      await tx.guest.createMany({
        data: guestList.map((entry, index) => ({
          ...entry, weddingId: wedding.id, rsvpStatus: status, email: kind === "group" ? entry.email : index === 0 ? email : null,
          groupId, groupName: groupId ? groupName : null, groupType: groupId ? kind : null, registrationKey,
        })),
      });
      return true;
    });
    if (!created) return NextResponse.json({ ok: true }, { headers });
  }

  await confirmGuests(wedding, guestList, kind === "group" ? null : email, status === "confirmed" ? "rsvp-confirmed" : "rsvp-declined", lang);
  await logActivitySignal("rsvp", getClientIp(req), activityEmail);
  return NextResponse.json({ ok: true }, { headers });
}

export const GET = withErrorLogging(GETImpl);
export const POST = withErrorLogging(POSTImpl);
