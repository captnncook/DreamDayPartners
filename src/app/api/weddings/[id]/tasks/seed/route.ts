import { NextRequest, NextResponse } from "next/server";
import { getSession, isSessionRequestAllowed } from "@/lib/session";
import { canAccessWedding } from "@/lib/wedding-access";
import { seedStarterTasks } from "@/lib/starterTasks";
import { withErrorLogging } from "@/lib/apiErrorLogging";

async function POSTHandler(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

  if (!isSessionRequestAllowed(req)) return Response.json({ error: "Geen toegang" }, { status: 403 });
  const { id } = await params;
  if (!(await canAccessWedding(user, id, "team"))) return Response.json({ error: "Niet gevonden" }, { status: 404 });
  await seedStarterTasks(id);

  return NextResponse.json({ ok: true });
}

export const POST = withErrorLogging(POSTHandler);
