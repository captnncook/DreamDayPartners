import { getSession, isSessionRequestAllowed } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { withErrorLogging } from "@/lib/apiErrorLogging";
import { logAdminEvent } from "@/lib/adminEvent";
import { weddingInactivityCutoff } from "@/lib/wedding-activity";
import { deleteFile } from "@/lib/r2";

export const DELETE = withErrorLogging(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const admin = await getSession();
  if (admin?.role !== "admin" || !isSessionRequestAllowed(req)) return Response.json({ error: "Geen toegang." }, { status: 403 });
  const { id } = await params;
  const result = await prisma.$transaction(async tx => {
    const [wedding] = await tx.$queryRaw<{ title: string; lastActivityAt: Date }[]>`
      SELECT title, "lastActivityAt" FROM weddings WHERE id = ${id} FOR UPDATE
    `;
    if (!wedding) return { status: 404 as const };
    if (wedding.lastActivityAt > weddingInactivityCutoff()) return { status: 409 as const };
    const documents = await tx.document.findMany({ where: { weddingId: id }, select: { fileKey: true } });
    const prefix = `weddings/${id}/`;
    const keys = [...new Set(documents.map(doc => doc.fileKey).filter(key =>
      key.startsWith(prefix) && /^[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9]+)?$/.test(key.slice(prefix.length)),
    ))];
    const shared = await tx.document.findMany({
      where: { weddingId: { not: id }, fileKey: { in: keys } }, select: { fileKey: true },
    });
    const sharedKeys = new Set(shared.map(doc => doc.fileKey));
    await tx.wedding.delete({ where: { id } });
    return { status: 200 as const, keys: keys.filter(key => !sharedKeys.has(key)), title: wedding.title };
  });
  if (result.status === 404) return Response.json({ error: "Bruiloft niet gevonden." }, { status: 404 });
  if (result.status === 409) return Response.json({ error: "Deze bruiloft heeft in de afgelopen vier maanden activiteit gehad." }, { status: 409 });

  await logAdminEvent("wedding_deleted", `Inactieve bruiloft verwijderd: ${result.title} (${id})`);
  let failed = 0;
  for (let offset = 0; offset < result.keys.length; offset += 10) {
    const files = await Promise.allSettled(result.keys.slice(offset, offset + 10).map(deleteFile));
    failed += files.filter(file => file.status === "rejected").length;
  }
  if (failed) console.error("Wedding file cleanup failed", id, failed);
  return Response.json({ ok: true, ...(failed ? { warning: `${failed} bestanden konden niet uit de opslag worden verwijderd.` } : {}) });
});
