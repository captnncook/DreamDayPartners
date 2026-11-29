import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { downloadWeddingDocument } from "@/lib/wedding-documents";
import { withErrorLogging } from "@/lib/apiErrorLogging";

async function GETImpl(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

  const key = req.nextUrl.searchParams.get("key");
  if (!key) return NextResponse.json({ error: "key vereist" }, { status: 400 });

  return downloadWeddingDocument(user, { fileKey: key });
}

export const GET = withErrorLogging(GETImpl);
