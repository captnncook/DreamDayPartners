"use client";

import UploadZone, { uploadForm, useFileUpload } from "@/components/UploadZone";
import WeddingDocumentRows from "@/components/WeddingDocumentRows";
import { DOCUMENT_ACCEPT, isDocumentImage } from "@/lib/document-categories";
import Link from "next/link";
import { useState } from "react";

interface Doc {
  id: string;
  name: string;
  mimeType: string;
  category: string;
  uploadedBy: string;
}

interface Props {
  documents: Doc[];
  weddingId: string;
  wvId: string;
  userId: string;
  isPlanner?: boolean;
  isVendor?: boolean;
  isCouple?: boolean;
}

export default function FileVault({ documents: initial, weddingId, wvId, userId, isPlanner, isVendor, isCouple }: Props) {
  const [docs, setDocs] = useState(initial.filter(doc => !isDocumentImage(doc)));
  const upload = useFileUpload();
  const canUpload = isPlanner || isVendor || isCouple;
  const rows = docs.map(doc => ({
    ...doc,
    canCategorize: Boolean(doc.uploadedBy === userId || isPlanner || isCouple),
    canDelete: Boolean(doc.uploadedBy === userId || isPlanner),
  }));

  function handleUpload(files: File[]) {
    void upload.run(files, async (file, progress) => {
      const form = new FormData();
      form.set("file", file);
      form.set("vendorBookingId", wvId);
      const result = await uploadForm<{ document: Doc }>(`/api/weddings/${weddingId}/files`, form, progress);
      return result.document;
    }, added => setDocs(current => [...added, ...current]));
  }

  return (
    <section className="card p-6">
      <div className="ddp-module-heading">
        <h3 className="dash-section-title">Bestanden</h3>
        <Link href={`/weddings/${weddingId}/files`} className="text-sm text-gold-deep">Alle documenten →</Link>
      </div>
      {canUpload && <div className="mb-5">
        <UploadZone accept={DOCUMENT_ACCEPT} label="Bestanden kiezen" onFiles={handleUpload} state={upload.state} />
      </div>}
      {rows.length ? <WeddingDocumentRows documents={rows} weddingId={weddingId}
        onCategory={(file, category) => setDocs(current => current.map(doc => doc.id === file ? { ...doc, category } : doc))}
        onDelete={file => setDocs(current => current.filter(doc => doc.id !== file))} />
        : <p className="text-sm text-muted">Nog geen documenten gedeeld.</p>
      }
    </section>
  );
}
