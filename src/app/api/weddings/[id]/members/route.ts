import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { weddingTaskAccess } from "@/lib/wedding-tasks";
import { prisma } from "@/lib/prisma";
import { withErrorLogging } from "@/lib/apiErrorLogging";

// Returns all people assignable to tasks for this wedding:
// team members (planner, couple, team_member) + linked vendors who have a user account
async function GETHandler(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

  const { id } = await params;
  if (!(await weddingTaskAccess(user, id))?.manage) return Response.json({ error: "Niet gevonden" }, { status: 404 });

  const [teamMembers, weddingVendors, wedding] = await Promise.all([
    prisma.weddingTeamMember.findMany({
      where: { weddingId: id },
      include: { user: { select: { id: true, name: true, role: true, vendorType: true } } },
    }),
    prisma.weddingVendor.findMany({
      where: { weddingId: id, portalAccess: true },
      include: { vendor: { select: { id: true, name: true, category: true, userId: true, contactPerson: true } } },
    }),
    prisma.wedding.findUnique({
      where: { id },
      select: { owner: { select: { id: true, name: true, role: true, vendorType: true } } },
    }),
  ]);

  const members: { id: string; name: string; label: string }[] = [];
  const seen = new Set<string>();

  const owner = wedding?.owner;
  const team = owner && owner.role !== "vendor" ? [...teamMembers, { user: owner }] : teamMembers;
  for (const tm of team) {
    if (!seen.has(tm.user.id)) {
      seen.add(tm.user.id);
      const roleLabel =
        tm.user.role === "couple" ? "Bruidspaar" :
        tm.user.role === "planner" ? "Weddingplanner" :
        tm.user.role === "team_member" ? "Teamlid" : tm.user.role;
      members.push({ id: tm.user.id, name: tm.user.name, label: roleLabel });
    }
  }

  for (const wv of weddingVendors) {
    if (wv.vendor.userId && !seen.has(wv.vendor.userId)) {
      seen.add(wv.vendor.userId);
      members.push({
        id: wv.vendor.userId,
        name: wv.vendor.contactPerson || wv.vendor.name,
        label: wv.vendor.category,
      });
    }
  }

  return NextResponse.json({ members });
}

export const GET = withErrorLogging(GETHandler);
