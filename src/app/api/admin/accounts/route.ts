import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { withErrorLogging } from "@/lib/apiErrorLogging";

async function GETImpl(req: NextRequest) {
  const user = await getSession();
  if (!user || user.role !== "admin") return NextResponse.json({ error: "Geen toegang" }, { status: 403 });

  const { searchParams } = req.nextUrl;
  const query = searchParams.get("q")?.trim().slice(0, 200) ?? "";
  const role = searchParams.get("role") ?? "";
  const pageSize = 100;
  const page = Math.min(100000, Math.max(1, Number.parseInt(searchParams.get("page") ?? "1", 10) || 1));
  const where: Prisma.UserWhereInput = {
    ...(query ? { OR: [{ name: { contains: query, mode: "insensitive" } }, { email: { contains: query, mode: "insensitive" } }] } : {}),
    ...(role ? { role } : {}),
  };

  const [accounts, total] = await prisma.$transaction([
    prisma.$queryRaw<{ id: string }[]>`
      SELECT id FROM users
      WHERE true
        ${role ? Prisma.sql`AND role = ${role}` : Prisma.empty}
        ${query ? Prisma.sql`AND (name ILIKE ${`%${query}%`} OR email ILIKE ${`%${query}%`})` : Prisma.empty}
      ORDER BY lower(name), name, id LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}
    `,
    prisma.user.count({ where }),
  ]);

  const users = await prisma.user.findMany({
    where: { ...where, id: { in: accounts.map(account => account.id) } },
    select: {
      id: true, name: true, email: true, role: true, vendorType: true,
      isPremium: true, createdAt: true, passwordHash: true,
      stripeSubscriptionId: true, stripeCancelAtPeriodEnd: true,
      stripeCurrentPeriodEnd: true, stripePaymentFailedAt: true,
      vendorTypeChange: { select: { proposedType: true, expiresAt: true, email: true, previousType: true } },
    },
  });
  const byId = new Map(users.map(account => [account.id, account]));
  const now = new Date();
  return NextResponse.json({
    total, page, pageSize,
    users: accounts.flatMap(({ id }) => {
      const account = byId.get(id);
      if (!account) return [];
      const { passwordHash, vendorTypeChange, ...details } = account;
      const isPending = vendorTypeChange && vendorTypeChange.expiresAt > now &&
        vendorTypeChange.email === details.email && vendorTypeChange.previousType === details.vendorType;
      return [{ ...details, hasPassword: Boolean(passwordHash), pendingVendorType: isPending ? vendorTypeChange.proposedType : null }];
    }),
  });
}

export const GET = withErrorLogging(GETImpl);
