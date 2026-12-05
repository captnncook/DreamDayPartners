import { prisma } from "@/lib/prisma";
import { getSession, isSessionRequestAllowed } from "@/lib/session";
import { withErrorLogging } from "@/lib/apiErrorLogging";

export const GET = withErrorLogging(async () => {
  const user = await getSession();
  if (user?.role !== "vendor") return Response.json({ error: "Geen toegang" }, { status: 403 });
  const account = await prisma.user.findUnique({ where: { id: user.id }, select: { vendorTaskTemplates: true } });
  return Response.json({ templates: account?.vendorTaskTemplates ?? [] });
});

export const PUT = withErrorLogging(async (request: Request) => {
  const user = await getSession();
  if (user?.role !== "vendor" || !isSessionRequestAllowed(request)) return Response.json({ error: "Geen toegang" }, { status: 403 });
  const body = await request.json().catch(() => null);
  const items = body?.templates;
  if (!Array.isArray(items) || items.length > 30 || items.some(item =>
    typeof item?.title !== "string" || !item.title.trim() || item.title.length > 200 ||
    typeof item.description !== "string" || item.description.length > 4000
  )) return Response.json({ error: "Controleer je standaardtaken." }, { status: 400 });

  const templates = items.map(({ title, description }) => ({ title: title.trim(), description: description.trim() }));
  await prisma.user.update({ where: { id: user.id }, data: { vendorTaskTemplates: templates } });
  return Response.json({ templates });
});
