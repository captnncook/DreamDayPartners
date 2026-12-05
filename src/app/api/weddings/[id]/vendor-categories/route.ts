import { prisma } from "@/lib/prisma";
import { getSession, isSessionRequestAllowed } from "@/lib/session";
import { canAccessWedding, weddingAccessWhere } from "@/lib/wedding-access";
import { VENDOR_CATEGORY_VALUES } from "@/lib/registration-categories";
import { withErrorLogging } from "@/lib/apiErrorLogging";

export const PATCH = withErrorLogging(async (request: Request, { params }: { params: Promise<{ id: string }> }) => {
  const user = await getSession();
  if (!user || !isSessionRequestAllowed(request)) return Response.json({ error: "Geen toegang" }, { status: 403 });
  const { id } = await params;
  if (!await canAccessWedding(user, id, "couple")) return Response.json({ error: "Niet gevonden" }, { status: 404 });
  const { category, hidden } = await request.json().catch(() => ({}));
  if (typeof hidden !== "boolean" || !VENDOR_CATEGORY_VALUES.some(value => value === category)) {
    return Response.json({ error: "Onbekende leverancierssoort." }, { status: 400 });
  }
  const changed = await prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM weddings WHERE id = ${id} FOR UPDATE`;
    const wedding = await tx.wedding.findFirst({
      where: { AND: [{ id }, weddingAccessWhere(user, "couple")] },
      select: { hiddenVendorCategories: true },
    });
    if (!wedding) return null;
    const categories = new Set(wedding.hiddenVendorCategories);
    if (hidden) categories.add(category);
    else categories.delete(category);
    const hiddenVendorCategories = [...categories];
    await tx.wedding.update({ where: { id }, data: { hiddenVendorCategories } });
    return hiddenVendorCategories;
  });
  return changed ? Response.json({ hiddenVendorCategories: changed }) : Response.json({ error: "Niet gevonden" }, { status: 404 });
});
