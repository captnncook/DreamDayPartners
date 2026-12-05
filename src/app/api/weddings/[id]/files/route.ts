import { NextRequest } from "next/server";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { getSession, isSessionRequestAllowed } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { canAccessWedding } from "@/lib/wedding-access";
import { documentManageWhere, documentReadWhere } from "@/lib/wedding-documents";
import { authorizeWeddingVendor } from "@/lib/vendorAuth";
import { r2, R2_BUCKET } from "@/lib/r2";
import { v4 as uuidv4 } from "uuid";
import { withErrorLogging } from "@/lib/apiErrorLogging";

async function GETHandler(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;

  if (!(await canAccessWedding(session, id, "portal"))) return Response.json({ error: "Niet gevonden" }, { status: 404 });

  const [documents, categorisable, deletable] = await Promise.all([
    prisma.document.findMany({
      where: { AND: [{ weddingId: id }, documentReadWhere(session)] },
      include: { uploader: { select: { id: true, name: true, role: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.document.findMany({ where: { AND: [{ weddingId: id }, documentManageWhere(session, true)] }, select: { id: true } }),
    prisma.document.findMany({ where: { AND: [{ weddingId: id }, documentManageWhere(session)] }, select: { id: true } }),
  ]);
  const editIds = new Set(categorisable.map(doc => doc.id));
  const deleteIds = new Set(deletable.map(doc => doc.id));

  return Response.json({
    documents: documents.map(doc => ({ ...doc, canCategorize: editIds.has(doc.id), canDelete: deleteIds.has(doc.id) })),
    canUpload: session.role !== "vendor",
  });
}

async function POSTHandler(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;

  if (!isSessionRequestAllowed(req)) return Response.json({ error: "Geen toegang" }, { status: 403 });
  if (!(await canAccessWedding(session, id, "portal"))) return Response.json({ error: "Niet gevonden" }, { status: 404 });

  const formData = await req.formData();
  const file = formData.get("file");
  const bookingId = formData.get("vendorBookingId");
  if (typeof bookingId === "string" && bookingId) {
    const auth = await authorizeWeddingVendor(session, bookingId, id, "collaborate");
    if (!auth.ok) return auth.response;
  } else if (session.role === "vendor" || bookingId !== null) {
    return Response.json({ error: "Geldige leveranciersboeking vereist" }, { status: 400 });
  }
  if (!(file instanceof File)) return Response.json({ error: "Geen bestand meegegeven" }, { status: 400 });
  const suppliedCategory = formData.get("category");
  const category = typeof suppliedCategory === "string" && suppliedCategory ? suppliedCategory : "uncategorized";
  const name = (formData.get("name") as string) || file?.name || "bestand";

  if (file.size > 50 * 1024 * 1024) return Response.json({ error: "Bestand is groter dan 50 MB" }, { status: 400 });

  // Validate R2 configuration
  if (!process.env.R2_ACCOUNT_ID || !process.env.R2_ACCESS_KEY_ID || !process.env.R2_SECRET_ACCESS_KEY) {
    return Response.json(
      { error: "Cloudflare R2 is niet geconfigureerd. Voeg R2_ACCOUNT_ID, R2_ACCESS_KEY_ID en R2_SECRET_ACCESS_KEY toe als omgevingsvariabelen." },
      { status: 503 }
    );
  }

  const ext = file.name.match(/\.([a-z0-9]{1,10})$/i)?.[1] ?? "";
  const fileKey = `weddings/${id}/${uuidv4()}${ext ? `.${ext}` : ""}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  try {
    await r2.send(
      new PutObjectCommand({
        Bucket: R2_BUCKET,
        Key: fileKey,
        Body: buffer,
        ContentType: file.type || "application/octet-stream",
        ContentLength: buffer.length,
      })
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Onbekende fout";
    console.error("[R2 upload error]", err);
    return Response.json({ error: `Upload mislukt: ${message}` }, { status: 502 });
  }

  const document = await prisma.document.create({
    data: {
      weddingId: id,
      name,
      fileKey,
      mimeType: file.type || "application/octet-stream",
      fileSize: file.size,
      category,
      uploadedBy: session.id,
      visibility: bookingId ? "vendor" : "team",
      vendorBookingId: typeof bookingId === "string" ? bookingId : null,
    },
    include: { uploader: { select: { id: true, name: true, role: true } } },
  });

  return Response.json({ document: { ...document, canCategorize: true, canDelete: true } }, { status: 201 });
}

export const GET = withErrorLogging(GETHandler);
export const POST = withErrorLogging(POSTHandler);
