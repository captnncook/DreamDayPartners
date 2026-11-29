import { prisma } from "@/lib/prisma";
import { setSession } from "@/lib/session";
import { generateWeddingCode, generateRsvpSlug } from "@/lib/wedding-id";
import { sendMail, claimWelcomeEmail } from "@/lib/mail";
import { geocodeCity } from "@/lib/geocode";

export async function completePendingRegistrationViaOAuth(
  verifiedToken: string,
  identity: { email: string; subject: string },
  appUrl: string
): Promise<{ ok: true; redirect: string } | { ok: false; error: string }> {
  const rows = await prisma.$queryRawUnsafe<Array<{
    id: string; email: string; type: string; data: string; verified: boolean; codeExpiresAt: Date;
  }>>(
    `SELECT * FROM "pending_registrations" WHERE "verifiedToken" = $1`,
    verifiedToken
  );

  const pending = rows[0];
  if (!pending || !pending.verified || pending.codeExpiresAt <= new Date()) return { ok: false, error: "Verificatietoken verlopen. Start opnieuw." };
  if (pending.email.toLowerCase() !== identity.email) {
    return { ok: false, error: "Het e-mailadres van je Google-account komt niet overeen met het verificatie-emailadres." };
  }

  const existing = await prisma.user.findFirst({
    where: { OR: [{ email: pending.email }, { googleSubject: identity.subject }] }, select: { id: true },
  });
  if (existing) return { ok: false, error: "Dit account bestaat al. Log in en koppel Google via Instellingen." };
  if (!["couple", "vendor"].includes(pending.type)) return { ok: false, error: "Ongeldig registratietype" };

  const data = JSON.parse(pending.data);

  const consumed = await prisma.$executeRaw`DELETE FROM "pending_registrations" WHERE "verifiedToken" = ${verifiedToken}
    AND verified = true AND "codeExpiresAt" > (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')`;
  if (!consumed) return { ok: false, error: "Verificatietoken verlopen. Start opnieuw." };

  if (pending.type === "couple") {
    const { partner1, partner2, date, endDate, venue, venueVendorId, budget } = data;
    const coupleName = partner1 && partner2 ? `${partner1} & ${partner2}` : partner1 || "Bruidspaar";

    const user = await prisma.user.create({
      data: { email: pending.email, googleSubject: identity.subject, name: coupleName, role: "couple", isPremium: false },
    });
    await setSession(user.id);

    // Als een leverancier deze bruiloft al zelf had geregistreerd bestaat er
    // al een Wedding op dit e-mailadres — koppelen i.p.v. dupliceren.
    const existingWedding = await prisma.wedding.findFirst({
      where: { OR: [{ coupleEmail1: pending.email }, { coupleEmail2: pending.email }] },
    });
    if (existingWedding) {
      await prisma.wedding.updateMany({ where: { id: existingWedding.id, owner: { role: "vendor" } }, data: { ownerId: user.id } });
      await prisma.weddingTeamMember.upsert({
        where: { weddingId_userId: { weddingId: existingWedding.id, userId: user.id } },
        update: {},
        create: { weddingId: existingWedding.id, userId: user.id, role: "couple" },
      });
      return { ok: true, redirect: `${appUrl}/weddings/${existingWedding.id}` };
    }

    const weddingDate = date ? new Date(date) : new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);
    const title = partner1 && partner2 ? `Bruiloft ${partner1} & ${partner2}` : "Mijn Bruiloft";
    const email2 = `partner-${user.id.slice(0, 8)}@dreamday.local`;
    const weddingCode = generateWeddingCode(pending.email, email2, weddingDate.toISOString().split("T")[0]);
    const rsvpToken = generateRsvpSlug(partner1 || coupleName, partner2);

    const wedding = await prisma.wedding.create({
      data: {
        weddingCode,
        rsvpToken,
        title,
        date: weddingDate,
        endDate: endDate ? new Date(endDate) : null,
        venue: venue || null,
        coupleEmail1: pending.email,
        coupleEmail2: email2,
        ownerId: user.id,
      },
    });
    await prisma.weddingTeamMember.create({ data: { weddingId: wedding.id, userId: user.id, role: "couple" } });
    await prisma.budget.create({ data: { weddingId: wedding.id, totalAmount: budget ? parseFloat(String(budget)) : 0 } });

    // Zelfde koppeling als in de e-mail/wachtwoord-registratieflow: als het
    // bruidspaar een bestaande catalogus-locatie koos, direct als uitgenodigd
    // Dream Team-lid koppelen. Best-effort: mag registratie nooit laten falen.
    if (venueVendorId) {
      try {
        const venueVendor = await prisma.vendor.findUnique({ where: { id: venueVendorId } });
        if (venueVendor) {
          const weddingVendor = await prisma.weddingVendor.create({
            data: { weddingId: wedding.id, vendorId: venueVendor.id, status: "invited" },
          });
          if (venueVendor.userId) {
            await prisma.notification.create({
              data: {
                userId: venueVendor.userId,
                weddingId: wedding.id,
                type: "vendor_invite",
                content: `Je bent gekoppeld als trouwlocatie aan het Dream Team van "${title}".`,
                relatedType: "weddingVendor",
                relatedId: weddingVendor.id,
              },
            });
          }
        }
      } catch {
        // koppeling mislukt: registratie mag gewoon doorgaan
      }
    }

    return { ok: true, redirect: `${appUrl}/weddings/${wedding.id}` };
  }

  if (pending.type === "vendor") {
    const { businessName, category, contactPerson, phone, website, city } = data;

    const user = await prisma.user.create({
      data: { email: pending.email, googleSubject: identity.subject, name: contactPerson || businessName, role: "vendor", vendorType: category, isPremium: false },
    });
    await setSession(user.id);

    const geo = await geocodeCity(city);

    await prisma.vendor.create({
      data: {
        name: businessName,
        category,
        contactPerson: contactPerson || null,
        email: pending.email,
        phone: phone || null,
        website: website || null,
        city: city || null,
        latitude: geo.latitude ?? null,
        longitude: geo.longitude ?? null,
        userId: user.id,
      },
    });

    const tpl = claimWelcomeEmail(businessName);
    await sendMail({ to: pending.email, subject: tpl.subject, html: tpl.html, role: "vendor", name: businessName });

    return { ok: true, redirect: `${appUrl}/leveranciers/mijn-profiel` };
  }

  return { ok: false, error: "Ongeldig registratietype" };
}
