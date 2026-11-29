import { NextResponse } from "next/server";
import { isSessionRequestAllowed, stopImpersonation } from "@/lib/session";
import { logAdminEvent } from "@/lib/adminEvent";
import { withErrorLogging } from "@/lib/apiErrorLogging";

async function POSTImpl(req: Request) {
  if (!isSessionRequestAllowed(req)) return NextResponse.json({ error: "Geen toegang" }, { status: 403 });
  const result = await stopImpersonation();
  if (!result) return NextResponse.json({ error: "Geen toegang" }, { status: 403 });
  const { admin, target } = result;
  if (target) {
    await logAdminEvent("impersonate_stop", `${admin.name} (admin) stopte met meekijken als ${target.name}`, target.email);
  }

  return NextResponse.json({ ok: true });
}

export const POST = withErrorLogging(POSTImpl);
