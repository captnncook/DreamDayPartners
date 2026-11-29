import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendMail, rsvpConfirmationEmail } from "@/lib/mail";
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

function optionalText(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) || null : null;
}

async function POSTImpl(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const body = await req.json().catch(() => null);
  const email = optionalText(body?.email, 254)?.toLowerCase();
  const status = body?.rsvpStatus;
  const inputs: unknown[] = Array.isArray(body?.guests) ? body.guests : [];
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !["confirmed", "declined"].includes(status) ||
      !inputs.length || inputs.length > 20) return NextResponse.json({ error: "Ongeldige reactie" }, { status: 400, headers });

  const guestList = inputs.flatMap((input) => {
    if (!input || typeof input !== "object" || !("name" in input)) return [];
    const name = optionalText(input.name, 160);
    if (!name) return [];
    return [{
      name,
      dietary: optionalText("dietary" in input ? input.dietary : null, 1000),
      allergies: optionalText("allergies" in input ? input.allergies : null, 1000),
      isChild: "isChild" in input && input.isChild === true,
    }];
  });
  if (guestList.length !== inputs.length) return NextResponse.json({ error: "Naam verplicht" }, { status: 400, headers });

  const { guest, wedding } = await inviteContext(token);
  if (!wedding) return NextResponse.json({ error: "Niet gevonden" }, { status: 404, headers });
  if (guest) {
    if (guestList.length !== 1 || (guest.email && guest.email.toLowerCase() !== email)) {
      return NextResponse.json({ error: "Ongeldige reactie voor deze uitnodiging" }, { status: 400, headers });
    }
    const { dietary, allergies, isChild } = guestList[0];
    const result = await prisma.guest.updateMany({
      where: { id: guest.id, rsvpToken: token, weddingId: wedding.id },
      data: { rsvpStatus: status, dietary, allergies, isChild },
    });
    if (!result.count) return NextResponse.json({ error: "Niet gevonden" }, { status: 404, headers });
  } else {
    await prisma.guest.createMany({
      data: guestList.map((entry, index) => ({
        ...entry, weddingId: wedding.id, rsvpStatus: status, email: index === 0 ? email : null,
      })),
    });
  }

  const tpl = rsvpConfirmationEmail(wedding.title, wedding.date, wedding.venue, status === "confirmed", guestList.map(({ name }) => name));
  await sendMail({ to: email, subject: tpl.subject, html: tpl.html, role: "couple" });
  await logActivitySignal("rsvp", getClientIp(req), email);
  return NextResponse.json({ ok: true }, { headers });
}

export const GET = withErrorLogging(GETImpl);
export const POST = withErrorLogging(POSTImpl);
