import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession, isSessionRequestAllowed } from "@/lib/session";
import { budgetItemInput, budgetItemsWhere, budgetItemVendor, invoiceHref, validBudgetAmount, weddingBudgetAccess } from "@/lib/wedding-budget";
import { withErrorLogging } from "@/lib/apiErrorLogging";

type Params = { params: Promise<{ id: string }> };

async function GETImpl(_req: NextRequest, { params }: Params) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

  const { id } = await params;
  const access = await weddingBudgetAccess(user, id);
  if (!access) return Response.json({ error: "Niet gevonden" }, { status: 404 });
  const budget = await prisma.budget.findUnique({
    where: { weddingId: id },
    select: { totalAmount: true, currency: true, items: {
      where: budgetItemsWhere(access), include: budgetItemVendor, orderBy: { category: "asc" },
    } },
  });

  return NextResponse.json({
    budget: {
      totalAmount: access.manage ? budget?.totalAmount ?? 0 : null,
      currency: budget?.currency ?? "EUR",
      items: (budget?.items ?? []).map(item => ({ ...item, invoiceUrl: invoiceHref(item.invoiceUrl, id) })),
    },
    canManage: access.manage,
    vendorBookingId: access.bookings[0]?.id,
  });
}

async function PUTImpl(req: NextRequest, { params }: Params) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });
  if (!isSessionRequestAllowed(req)) return Response.json({ error: "Geen toegang" }, { status: 403 });

  const { id } = await params;
  if (!(await weddingBudgetAccess(user, id))?.manage) return Response.json({ error: "Niet gevonden" }, { status: 404 });
  const { totalAmount } = await req.json();
  if (!validBudgetAmount(totalAmount)) return Response.json({ error: "Ongeldig budgetbedrag" }, { status: 400 });

  const budget = await prisma.budget.upsert({
    where: { weddingId: id },
    create: { weddingId: id, totalAmount },
    update: { totalAmount },
  });
  return NextResponse.json({ budget });
}

async function POSTImpl(req: NextRequest, { params }: Params) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });
  if (!isSessionRequestAllowed(req)) return Response.json({ error: "Geen toegang" }, { status: 403 });

  const { id } = await params;
  const access = await weddingBudgetAccess(user, id);
  if (!access) return Response.json({ error: "Niet gevonden" }, { status: 404 });

  const body = await req.json();
  const data = await budgetItemInput(body, user, id, access);
  if (!data?.category || !data.description || (!access.manage && data.actual === undefined)) {
    return Response.json({ error: "Controleer de gegevens van deze budgetpost." }, { status: 400 });
  }
  const vendorId = access.manage ? body.vendorId || null : access.bookings[0].vendorId;
  if (access.manage && vendorId && !(await prisma.weddingVendor.findFirst({
    where: { weddingId: id, vendorId }, select: { id: true },
  }))) return Response.json({ error: "Onbekende leverancier" }, { status: 400 });

  const budget = await prisma.budget.upsert({ where: { weddingId: id }, update: {}, create: { weddingId: id } });
  const item = await prisma.budgetItem.create({
    data: { ...data, category: data.category, description: data.description, budgetId: budget.id, vendorId },
    include: budgetItemVendor,
  });

  return NextResponse.json({ item }, { status: 201 });
}

export const GET = withErrorLogging(GETImpl);
export const PUT = withErrorLogging(PUTImpl);
export const POST = withErrorLogging(POSTImpl);
