import { NextRequest, NextResponse } from "next/server";
import { isSessionRequestAllowed, startImpersonation } from "@/lib/session";
import { logAdminEvent } from "@/lib/adminEvent";
import { withErrorLogging } from "@/lib/apiErrorLogging";

async function POSTImpl(req: NextRequest) {
  if (!isSessionRequestAllowed(req)) return NextResponse.json({ error: "Geen toegang" }, { status: 403 });
  const body = await req.json().catch(() => ({}));
  const targetUserId = body?.userId;
  if (!targetUserId || typeof targetUserId !== "string") {
    return NextResponse.json({ error: "Geen gebruiker opgegeven" }, { status: 400 });
  }
  const result = await startImpersonation(targetUserId);
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: result.status });
  const { admin, target } = result;
  await logAdminEvent("impersonate_start", `${admin.name} (admin) kijkt mee als ${target.name}`, target.email);

  return NextResponse.json({ ok: true });
}

export const POST = withErrorLogging(POSTImpl);
