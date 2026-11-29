import { NextResponse } from "next/server";
import { clearSession, isSessionRequestAllowed } from "@/lib/session";

import { withErrorLogging } from "@/lib/apiErrorLogging";
async function POSTImpl(req: Request) {
  if (!isSessionRequestAllowed(req)) return NextResponse.json({ error: "Geen toegang" }, { status: 403 });
  await clearSession();
  return NextResponse.json({ ok: true });
}

export const POST = withErrorLogging(POSTImpl);
