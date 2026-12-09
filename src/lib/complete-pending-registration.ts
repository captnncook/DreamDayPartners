import { prisma } from "@/lib/prisma";
import { setSession } from "@/lib/session";
import { generateWeddingCode, generateRsvpSlug } from "@/lib/wedding-id";
import { sendMail, claimWelcomeEmail } from "@/lib/mail";
import { signupWeddingLocation } from "@/lib/wedding-location";
import { geocodeCity } from "@/lib/geocode";

export async function completePendingRegistrationViaOAuth(
  verifiedToken: string,
  identity: { email: string; subject: string; picture?: string | null },
): Promise<{ ok: true; redirect: string } | { ok: false; error: string }> {
  const rows = await prisma.$queryRaw<Array<{
    id: string; email: string; type: string; data: string; verified: boolean; codeExpiresAt: Date;
  }>>`SELECT id, email, type, data, verified, "codeExpiresAt"
      FROM "pending_registrations" WHERE "verifiedToken" = ${verifiedToken}`;

  const pending = rows[0];
  if (!pending || !pending.verified || pending.codeExpiresAt <= new Date()) return { ok: false, error: "Verificatietoken verlopen. Start opnieuw." };
  if (pending.email.toLowerCase() !== identity.email) {
    return { ok: false, error: "Het e-mailadres van je Google-account komt niet overeen met het verificatie-emailadres." };
  }

  if (pending.type !== "couple" && pending.type !== "vendor") return { ok: false, error: "Ongeldig registratietype" };
  return completeGoogleRegistration(pending.type, JSON.parse(pending.data), identity, verifiedToken);
}

type RegistrationData = {
  partner1?: string; partner2?: string; date?: string; endDate?: string; venue?: string; venueVendorId?: string;
  budget?: number; locationCity?: string; province?: string; businessName?: string; category?: string; contactPerson?: string; phone?: string; website?: string; city?: string;
};

const accountExists = { ok: false, error: "Dit account bestaat al. Log in en koppel Google via Instellingen." } as const;

export async function completeGoogleRegistration(
  type: "couple" | "vendor",
  data: RegistrationData,
  identity: { email: string; subject: string; picture?: string | null },
  verifiedToken?: string,
): Promise<{ ok: true; redirect: string } | { ok: false; error: string }> {
  const email = identity.email;
  const geo = type === "vendor" ? await geocodeCity(data.city) : {};
  const location = type === "couple" ? signupWeddingLocation(data.locationCity, data.province) : {};
  const result = await prisma.$transaction(async tx => {
    const existing = await tx.user.findFirst({
      where: { OR: [{ email: { equals: email, mode: "insensitive" } }, { googleSubject: identity.subject }] },
      select: { id: true },
    });
    if (existing) return accountExists;
    if (verifiedToken) {
      const consumed = await tx.$executeRaw`DELETE FROM "pending_registrations" WHERE "verifiedToken" = ${verifiedToken}
        AND verified = true AND "codeExpiresAt" > (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')`;
      if (!consumed) return { ok: false, error: "Verificatietoken verlopen. Start opnieuw." } as const;
    }

    if (type === "couple") {
      const { partner1, partner2, date, endDate, venue, budget } = data;
      const coupleName = partner1 && partner2 ? `${partner1} & ${partner2}` : partner1 || "Bruidspaar";

      const user = await tx.user.create({
        data: { email, googleSubject: identity.subject, name: coupleName, avatar: identity.picture ?? null, role: "couple", isPremium: false },
      });

      // Als een leverancier deze bruiloft al zelf had geregistreerd bestaat er
      // al een Wedding op dit e-mailadres — koppelen i.p.v. dupliceren.
      const existingWedding = await tx.wedding.findFirst({
        where: { OR: [{ coupleEmail1: email }, { coupleEmail2: email }] },
      });
      if (existingWedding) {
        await tx.wedding.updateMany({ where: { id: existingWedding.id, owner: { role: "vendor" } }, data: { ownerId: user.id } });
        if (Object.keys(location).length) await tx.wedding.update({ where: { id: existingWedding.id }, data: location });
        await tx.weddingTeamMember.upsert({
          where: { weddingId_userId: { weddingId: existingWedding.id, userId: user.id } },
          update: {},
          create: { weddingId: existingWedding.id, userId: user.id, role: "couple" },
        });
        return { ok: true, userId: user.id, redirect: `/weddings/${existingWedding.id}` } as const;
      }

      const weddingDate = date ? new Date(date) : new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);
      const title = partner1 && partner2 ? `Bruiloft ${partner1} & ${partner2}` : "Mijn Bruiloft";
      const email2 = `partner-${user.id.slice(0, 8)}@dreamday.local`;
      const weddingCode = generateWeddingCode(email, email2, weddingDate.toISOString().split("T")[0]);
      const rsvpToken = generateRsvpSlug(partner1 || coupleName, partner2);

      const wedding = await tx.wedding.create({
        data: {
          weddingCode,
          rsvpToken,
          title,
          date: weddingDate,
          endDate: endDate ? new Date(endDate) : null,
          venue: venue || null,
          ...location,
          coupleEmail1: email,
          coupleEmail2: email2,
          ownerId: user.id,
        },
      });
      await tx.weddingTeamMember.create({ data: { weddingId: wedding.id, userId: user.id, role: "couple" } });
      await tx.budget.create({ data: { weddingId: wedding.id, totalAmount: budget ? parseFloat(String(budget)) : 0 } });

      return { ok: true, userId: user.id, redirect: `/weddings/${wedding.id}`, venueWedding: { id: wedding.id, title } } as const;
    }

    const { businessName = "", category = "", contactPerson, phone, website, city } = data;
    const user = await tx.user.create({
      data: { email, googleSubject: identity.subject, name: contactPerson || businessName, role: "vendor", vendorType: category, isPremium: false },
    });
    await tx.vendor.create({
      data: {
        name: businessName, category, email, contactPerson: contactPerson || null, phone: phone || null,
        website: website || null, city: city || null, latitude: geo.latitude ?? null, longitude: geo.longitude ?? null, userId: user.id,
      },
    });
    return { ok: true, userId: user.id, redirect: "/leveranciers/mijn-profiel", businessName } as const;
  }).catch((error: unknown) => {
    if (typeof error === "object" && error && "code" in error && error.code === "P2002") return accountExists;
    throw error;
  });
  if (!result.ok) return result;
  if (!(await setSession(result.userId))) return { ok: false, error: "Inloggen is niet gelukt. Probeer opnieuw." };

  // Zelfde koppeling als in de e-mail/wachtwoord-registratieflow: als het
  // bruidspaar een bestaande catalogus-locatie koos, direct als uitgenodigd
  // Dream Team-lid koppelen. Best-effort: mag registratie nooit laten falen.
  if (data.venueVendorId && result.venueWedding) {
    try {
      const venueVendor = await prisma.vendor.findUnique({ where: { id: data.venueVendorId } });
      if (venueVendor) {
        const weddingVendor = await prisma.weddingVendor.create({
          data: { weddingId: result.venueWedding.id, vendorId: venueVendor.id, status: "invited" },
        });
        if (venueVendor.userId) {
          await prisma.notification.create({
            data: {
              userId: venueVendor.userId,
              weddingId: result.venueWedding.id,
              type: "vendor_invite",
              content: `Je bent gekoppeld als trouwlocatie aan het Dream Team van "${result.venueWedding.title}".`,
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

  if (result.businessName) {
    const tpl = claimWelcomeEmail(result.businessName);
    await sendMail({ to: email, subject: tpl.subject, html: tpl.html, role: "vendor", name: result.businessName });
  }
  return { ok: true, redirect: verifiedToken ? result.redirect : "/dashboard" };
}
