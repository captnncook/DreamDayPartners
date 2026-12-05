import { NextRequest } from "next/server";
import { getSession, isSessionRequestAllowed } from "@/lib/session";
import { deleteWeddingDocument, documentManageWhere, downloadWeddingDocument } from "@/lib/wedding-documents";
import { DOCUMENT_CATEGORIES, isDocumentImage } from "@/lib/document-categories";
import { prisma } from "@/lib/prisma";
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

export const PATCH = withErrorLogging(async (req: NextRequest, { params }: Params) => {
  const session = await getSession();
  if (!session) return Response.json({ error: "Niet ingelogd" }, { status: 401 });
  if (!isSessionRequestAllowed(req)) return Response.json({ error: "Geen toegang" }, { status: 403 });
  const body: unknown = await req.json().catch(() => null);
  const category = body && typeof body === "object" && "category" in body ? body.category : null;
  if (typeof category !== "string" || !Object.hasOwn(DOCUMENT_CATEGORIES, category)) {
    return Response.json({ error: "Kies een geldige documentcategorie." }, { status: 400 });
  }
  const { id, fileId } = await params;
  const where = { AND: [{ id: fileId, weddingId: id }, documentManageWhere(session, true)] };
  const doc = await prisma.document.findFirst({ where, select: { name: true, mimeType: true, category: true } });
  if (!doc || isDocumentImage(doc)) return Response.json({ error: "Document niet gevonden." }, { status: 404 });
  const updated = await prisma.document.updateMany({ where: { AND: [where, { category: doc.category }] }, data: { category } });
  return updated.count ? Response.json({ ok: true }) : Response.json({ error: "Het document is intussen gewijzigd." }, { status: 409 });
});
