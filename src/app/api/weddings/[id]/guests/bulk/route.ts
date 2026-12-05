import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { getSession, isSessionRequestAllowed } from "@/lib/session";
import { canAccessGuests } from "@/lib/wedding-guests";
import { guestEmail, guestInput, guestText } from "@/lib/guest-input";
import { confirmGuests } from "@/lib/guest-confirmations";
import { withErrorLogging } from "@/lib/apiErrorLogging";

export const POST = withErrorLogging(async (request: Request, { params }: { params: Promise<{ id: string }> }) => {
  const user = await getSession();
  if (!user || !isSessionRequestAllowed(request)) return Response.json({ error: "Geen toegang" }, { status: 403 });
  const { id } = await params;
  if (!await canAccessGuests(user, id, "write")) return Response.json({ error: "Niet gevonden" }, { status: 404 });
  const body = await request.json().catch(() => null);
  const rows: unknown = body?.guests;
  if (!Array.isArray(rows) || !rows.length || rows.length > 1000) {
    return Response.json({ error: "Voeg 1 tot 1.000 gasten per keer toe." }, { status: 400 });
  }

  const groups = new Map<string, string>();
  const entries = rows.map((row: Record<string, unknown>) => {
    const guest = guestInput(row);
    if (!guest) return null;
    const groupName = guestText(row.groupName, 120);
    const groupType = groupName ? row.groupType === "family" ? "family" : "group" : null;
    const key = groupName && JSON.stringify([groupType, groupName.toLowerCase()]);
    if (key && !groups.has(key)) groups.set(key, randomUUID());
    return { ...guest, weddingId: id, groupName, groupType, groupId: key ? groups.get(key) : null };
  });
  const invalid = entries.flatMap((entry, index) => entry ? [] : [index + 1]);
  if (invalid.length) return Response.json({ error: `Controleer naam en e-mailadres bij gast ${invalid.slice(0, 10).join(", ")}.` }, { status: 400 });

  const notification = body?.notify;
  const contactEmail = notification?.kind === "family" ? guestEmail(notification.contactEmail) : null;
  if (notification !== undefined && (!["family", "group"].includes(notification?.kind) ||
      entries.length < 2 || entries.length > 20 || groups.size !== 1 ||
      entries.some(entry => !entry?.groupName || entry.groupType !== notification.kind) ||
      (notification.kind === "family" && (!contactEmail || entries[0]?.email !== contactEmail)) ||
      (notification.kind === "group" && entries.some(entry => !entry?.email)))) {
    return Response.json({ error: "Controleer de contactgegevens van de familie of groep." }, { status: 400 });
  }

  const result = await prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM weddings WHERE id = ${id} FOR UPDATE`;
    const existing = await tx.guest.findMany({ where: { weddingId: id }, select: { name: true, groupName: true, groupType: true, groupId: true } });
    const key = (name: string, group: string | null, kind: string | null) => JSON.stringify([name.trim().toLowerCase(), group?.trim().toLowerCase() ?? "", kind]);
    const seen = new Set(existing.map(item => key(item.name, item.groupName, item.groupType)));
    const existingGroups = new Map(existing.filter(item => item.groupName && item.groupId)
      .map(item => [JSON.stringify([item.groupType, item.groupName!.toLowerCase()]), item.groupId!]));
    const data = entries.flatMap(entry => {
      if (!entry) return [];
      const identity = key(entry.name, entry.groupName, entry.groupType);
      if (seen.has(identity)) return [];
      seen.add(identity);
      const groupId = entry.groupName
        ? existingGroups.get(JSON.stringify([entry.groupType, entry.groupName.toLowerCase()])) ?? entry.groupId : null;
      return [{ ...entry, groupId }];
    });
    if (data.length) await tx.guest.createMany({ data });
    return { added: data, skipped: entries.length - data.length };
  });
  if (notification && result.added.length) {
    const wedding = await prisma.wedding.findUnique({ where: { id }, select: { title: true, date: true, venue: true } });
    if (wedding) await confirmGuests(wedding, result.added, contactEmail, "guest-list");
  }
  return Response.json({ imported: result.added.length, skipped: result.skipped }, { status: 201 });
});
