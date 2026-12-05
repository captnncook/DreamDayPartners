import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession, isSessionRequestAllowed } from "@/lib/session";
import { budgetItemInput, budgetItemsWhere, budgetItemVendor, weddingBudgetAccess } from "@/lib/wedding-budget";
import { withErrorLogging } from "@/lib/apiErrorLogging";

type Params = { params: Promise<{ id: string; itemId: string }> };

async function PATCHImpl(req: NextRequest, { params }: Params) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });
  if (!isSessionRequestAllowed(req)) return Response.json({ error: "Geen toegang" }, { status: 403 });

  const { id, itemId } = await params;
  const access = await weddingBudgetAccess(user, id);
  if (!access) return Response.json({ error: "Niet gevonden" }, { status: 404 });
  const scope = { id: itemId, budget: { weddingId: id }, AND: [budgetItemsWhere(access)] };
  if (!(await prisma.budgetItem.findFirst({ where: scope, select: { id: true } }))) {
    return Response.json({ error: "Niet gevonden" }, { status: 404 });
  }
  const data = await budgetItemInput(await req.json(), user, id, access);
  if (!data) return Response.json({ error: "Controleer de gegevens van deze budgetpost." }, { status: 400 });

  const item = await prisma.budgetItem.update({ where: scope, data, include: budgetItemVendor });
  return Response.json({ item });
}

async function DELETEImpl(req: NextRequest, { params }: Params) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });
  if (!isSessionRequestAllowed(req)) return Response.json({ error: "Geen toegang" }, { status: 403 });

  const { id, itemId } = await params;
  const access = await weddingBudgetAccess(user, id);
  if (!access) return Response.json({ error: "Niet gevonden" }, { status: 404 });
  const deleted = await prisma.budgetItem.deleteMany({ where: { id: itemId, budget: { weddingId: id }, ...budgetItemsWhere(access) } });
  if (!deleted.count) return Response.json({ error: "Niet gevonden" }, { status: 404 });
  return Response.json({ ok: true });
}

export const PATCH = withErrorLogging(PATCHImpl);
export const DELETE = withErrorLogging(DELETEImpl);
