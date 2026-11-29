import { NextRequest } from "next/server";
import { getSession, isSessionRequestAllowed } from "@/lib/session";
import { deleteWeddingDocument, downloadWeddingDocument } from "@/lib/wedding-documents";
import { withErrorLogging } from "@/lib/apiErrorLogging";

type Params = { params: Promise<{ id: string; fileId: string }> };

async function GETHandler(req: NextRequest, { params }: Params) {
  const session = await getSession();
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const { id, fileId } = await params;
  return downloadWeddingDocument(session, { id: fileId, weddingId: id }, req.nextUrl.searchParams.get("download") === "1");
}

async function DELETEHandler(req: NextRequest, { params }: Params) {
  const session = await getSession();
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });

  if (!isSessionRequestAllowed(req)) return Response.json({ error: "Geen toegang" }, { status: 403 });
  const { id, fileId } = await params;
  return deleteWeddingDocument(session, { id: fileId, weddingId: id });
}

export const GET = withErrorLogging(GETHandler);
export const DELETE = withErrorLogging(DELETEHandler);
