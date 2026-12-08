"use client";

import { useUndoRemoval } from "@/components/UndoRemoval";

import { Download, Trash2 } from "lucide-react";
import { useState } from "react";
import { useDreamDayDialog } from "./DreamDayDialogs";
import { DOCUMENT_CATEGORIES } from "@/lib/document-categories";

export type WeddingDocumentRow = {
  id: string;
  name: string;
  category: string;
  canCategorize: boolean;
  canDelete: boolean;
};

export default function WeddingDocumentRows({ documents, weddingId, onCategory, onDelete }: {
  documents: WeddingDocumentRow[];
  weddingId: string;
  onCategory: (id: string, category: string) => void;
  onDelete: (id: string) => void;
}) {
  const confirm = useDreamDayDialog();
  const [busy, setBusy] = useState<string>();
  const [error, setError] = useState("");

  async function save(doc: WeddingDocumentRow, category?: string) {
    if (busy) return;
    if (category === undefined && !await confirm(`‘${doc.name}’ verwijderen?`)) return;
    if (category === undefined) { removal.remove(doc.id, doc.name, doc); return; }
    await persist(doc, category);
  }

  const removal = useUndoRemoval("WeddingDocumentRows", (doc: WeddingDocumentRow) => persist(doc));
  async function persist(doc: WeddingDocumentRow, category?: string) {
    setBusy(doc.id);
    setError("");
    try {
      const result = await fetch(`/api/weddings/${weddingId}/files/${doc.id}`, category === undefined
        ? { method: "DELETE" }
        : { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ category }) });
      if (!result.ok) throw new Error((await result.json()).error ?? "De wijziging kon niet worden opgeslagen.");
      if (category === undefined) onDelete(doc.id);
      else onCategory(doc.id, category);
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "De wijziging kon niet worden opgeslagen.");
    } finally { setBusy(undefined); }
  }

  return <>
    {error && <p className="mb-3 text-sm text-danger" role="alert">{error}</p>}
    <ul className="divide-y divide-border border-y border-border">
      {documents.filter(doc => !removal.hidden.has(doc.id)).map(doc => <li key={doc.id} className="grid items-center gap-x-3 gap-y-2 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(8rem,11rem)_auto]">
        <span className="col-span-2 min-w-0 break-words sm:col-span-1">{doc.name}</span>
        {doc.canCategorize
          ? <select className="ddp-select min-w-0" aria-label={`Categorie van ${doc.name}`} disabled={Boolean(busy)}
              value={doc.category} onChange={event => save(doc, event.target.value)}>
              {!Object.hasOwn(DOCUMENT_CATEGORIES, doc.category) && <option value={doc.category}>{doc.category}</option>}
              {Object.entries(DOCUMENT_CATEGORIES).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          : <span className="min-w-0 text-sm text-muted">{DOCUMENT_CATEGORIES[doc.category] ?? doc.category}</span>}
        <div className="flex items-center justify-end gap-1">
          <a className="ddp-btn-secondary min-h-11 px-3" aria-label={`${doc.name} downloaden`} href={`/api/weddings/${weddingId}/files/${doc.id}?download=1`}><Download size={17} aria-hidden="true" /></a>
          {doc.canDelete && <button className="ddp-btn-ghost min-h-11 px-3" type="button" aria-label={`${doc.name} verwijderen`} disabled={Boolean(busy)} onClick={() => save(doc)}><Trash2 size={16} aria-hidden="true" /></button>}
        </div>
      </li>)}
    </ul>
  </>;
}
