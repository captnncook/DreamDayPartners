import { NextRequest, NextResponse } from "next/server";
import { getSession, isSessionRequestAllowed } from "@/lib/session";
import { deleteWeddingDocument } from "@/lib/wedding-documents";
import { withErrorLogging } from "@/lib/apiErrorLogging";

type Params = { params: Promise<{ id: string }> };

async function DELETEImpl(req: NextRequest, { params }: Params) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

  if (!isSessionRequestAllowed(req)) return NextResponse.json({ error: "Geen toegang" }, { status: 403 });
  const { id } = await params;

  return deleteWeddingDocument(user, { id });
}

export const DELETE = withErrorLogging(DELETEImpl);
