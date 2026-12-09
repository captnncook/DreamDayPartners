"use client";

import { LoadingSkeleton } from "@/components/Skeleton";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import UploadZone, { useFileUpload, uploadForm } from "@/components/UploadZone";
import WeddingDocumentRows, { type WeddingDocumentRow } from "@/components/WeddingDocumentRows";
import { DOCUMENT_ACCEPT, DOCUMENT_CATEGORIES, isDocumentImage } from "@/lib/document-categories";

type Document = WeddingDocumentRow & { mimeType: string; vendorBookingId?: string | null };

export default function FilesPage() {
  const { id } = useParams<{ id: string }>();
  const [documents, setDocuments] = useState<Document[]>([]);
  const [canUpload, setCanUpload] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showUpload, setShowUpload] = useState(false);
  const [category, setCategory] = useState("");
  const upload = useFileUpload();

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/weddings/${id}/files`, { signal: controller.signal }).then(async res => {
      if (!res.ok) throw new Error();
      const data = await res.json();
      setDocuments(data.documents);
      setCanUpload(data.canUpload);
    }).catch(() => {
      if (!controller.signal.aborted) setError("De bestanden konden niet worden opgehaald.");
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [id]);

  function handleUpload(files: File[]) {
    void upload.run(files, async (file, onProgress) => {
      const form = new FormData();
      form.set("file", file);
      const { document } = await uploadForm<{ document: Document }>(`/api/weddings/${id}/files`, form, onProgress);
      return document;
    }, added => {
      setDocuments(current => [...added, ...current]);
      setCategory("");
    });
  }

  const rows = documents.filter(doc => !isDocumentImage(doc));
  const categories = [...new Set(rows.map(doc => doc.category))];
  const filtered = category ? rows.filter(doc => doc.category === category) : rows;
  const standaloneImages = documents.filter(doc => !doc.vendorBookingId && isDocumentImage(doc) &&
    !["vendor-photo", "moodboard-photo"].includes(doc.category));

  return (
    <div className="ddp-workspace mx-auto max-w-5xl px-5 py-7 sm:px-8">
      <Link href={`/weddings/${id}`} className="text-sm text-gold-deep">← Terug naar de bruiloft</Link>
      <header className="mb-6 mt-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="ddp-display">Bestanden</h1>
          <p className="text-sm text-muted">Offertes, facturen en andere documenten voor deze bruiloft.</p>
        </div>
        {canUpload && <button className="ddp-btn-primary" type="button" aria-expanded={showUpload}
          disabled={upload.state?.busy} onClick={() => setShowUpload(open => !open)}>
          {showUpload ? "Uploadvenster sluiten" : "Bestanden toevoegen"}
        </button>}
      </header>
      {showUpload && <div className="mb-6">
        <UploadZone accept={DOCUMENT_ACCEPT} label="Bestanden kiezen" onFiles={handleUpload} state={upload.state} />
      </div>}
      {(category || categories.length > 1) && <label className="mb-4 grid max-w-60 gap-1 text-sm">Filter op categorie
        <select className="ddp-select" value={category} onChange={event => setCategory(event.target.value)}>
          <option value="">Alle categorieën</option>
          {[...new Set(category ? [...categories, category] : categories)].map(value =>
            <option key={value} value={value}>{DOCUMENT_CATEGORIES[value] ?? value}</option>)}
        </select>
      </label>}
      {loading ? <LoadingSkeleton label="Bestanden laden…" /> : error ? <p role="alert" className="text-danger">{error}</p> : (
        filtered.length ? <WeddingDocumentRows documents={filtered} weddingId={id}
          onCategory={(file, category) => setDocuments(current => current.map(doc => doc.id === file ? { ...doc, category } : doc))}
          onDelete={file => setDocuments(current => current.filter(doc => doc.id !== file))} />
        : <p className="text-muted">{category ? "Geen documenten in deze categorie." : "Nog geen documenten toegevoegd."}</p>
      )}
      {standaloneImages.length > 0 && <details className="mt-8">
        <summary className="cursor-pointer">Eerder geüploade afbeeldingen</summary>
        <ul className="mt-3 space-y-3">
          {standaloneImages.map(doc => <li key={doc.id} className="break-words">
            <a className="underline" href={`/api/weddings/${id}/files/${doc.id}?download=1`}>{doc.name} downloaden</a>
          </li>)}
        </ul>
      </details>}
    </div>
  );
}
