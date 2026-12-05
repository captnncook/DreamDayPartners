import { prisma } from "@/lib/prisma";
import { hashToken } from "@/lib/token-hash";
import { withErrorLogging } from "@/lib/apiErrorLogging";
import { isSessionRequestAllowed } from "@/lib/session";
import { logAdminEvent } from "@/lib/adminEvent";

export const POST = withErrorLogging(async (req: Request) => {
  if (!isSessionRequestAllowed(req)) return Response.json({ error: "Geen toegang." }, { status: 403 });
  const body = await req.json().catch(() => null);
  if (typeof body?.token !== "string" || !/^[a-zA-Z0-9_-]{43}$/.test(body.token)) {
    return Response.json({ error: "Deze bevestigingslink is ongeldig." }, { status: 400 });
  }
  const tokenHash = hashToken(body.token);
  const result = await prisma.$transaction(async tx => {
    const proposal = await tx.vendorTypeChange.findUnique({ where: { tokenHash } });
    if (!proposal || !(await tx.vendorTypeChange.deleteMany({ where: { tokenHash, expiresAt: { gt: new Date() } } })).count) return null;
    const updated = await tx.user.updateMany({
      where: { id: proposal.userId, email: proposal.email, vendorType: proposal.previousType, role: "vendor" },
      data: { vendorType: proposal.proposedType },
    });
    if (!updated.count) return null;

    // Sommige accounts beheren meerdere catalogusprofielen. Behoud profielen
    // met andere specialismen wanneer het account daar meerdere van heeft.
    const profiles = await tx.vendor.findMany({
      where: { userId: proposal.userId, archivedAt: null }, select: { id: true, category: true },
    });
    const ids = profiles.filter(profile => profiles.length === 1 || profile.category === proposal.previousType).map(profile => profile.id);
    await tx.vendor.updateMany({ where: { id: { in: ids }, userId: proposal.userId }, data: { category: proposal.proposedType } });
    return proposal;
  });
  if (!result) return Response.json({ error: "Deze link is verlopen, vervangen of al gebruikt." }, { status: 410 });
  await logAdminEvent("vendor_type_change", `Leverancierstype bevestigd: ${result.previousType ?? "geen"} → ${result.proposedType}`, result.email);
  return Response.json({ ok: true });
});
