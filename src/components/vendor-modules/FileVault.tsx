"use client";
import UploadZone, { uploadForm, useFileUpload } from "@/components/UploadZone";
import { useDreamDayDialog } from "@/components/DreamDayDialogs";
import Link from "next/link";
import { useState } from "react";
import { FileText, X } from "lucide-react";

interface Doc {
  id: string;
  name: string;
  fileKey: string;
  mimeType: string;
  fileSize: number;
  category: string;
  createdAt: string;
}

interface Props {
  documents: Doc[];
  weddingId: string;
  wvId: string;
  isPlanner?: boolean;
  isVendor?: boolean;
  isCouple?: boolean;
}

function fmtSize(bytes: number) {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / 1024 / 1024).toFixed(1) + " MB";
}

const CATEGORIES = [
  { key: "offerte", label: "Offerte" },
  { key: "factuur", label: "Factuur" },
  { key: "contract", label: "Contract" },
  { key: "moodboard", label: "Moodboard" },
  { key: "inspiratie", label: "Inspiratie" },
  { key: "overig", label: "Overig" },
];

function isDocument(doc: Pick<Doc, "name" | "mimeType" | "category">) {
  return !doc.mimeType.toLowerCase().startsWith("image/") &&
    !["vendor-photo", "moodboard-photo"].includes(doc.category) &&
    !/\.(?:avif|bmp|gif|heic|heif|ico|jpe?g|png|svg|tiff?|webp)$/i.test(doc.name);
}

const CATEGORY_LABELS: Record<string, string> = Object.fromEntries(CATEGORIES.map(c => [c.key, c.label]));


export default function FileVault({ documents: initial, weddingId, wvId, isPlanner, isVendor, isCouple }: Props) {
  const dreamDayDialog = useDreamDayDialog();
  const [docs, setDocs] = useState<Doc[]>(initial.filter(isDocument));
  const upload = useFileUpload();
  const [selectedCategory, setSelectedCategory] = useState("offerte");

  const canUpload = isPlanner || isVendor || isCouple;

  function handleUpload(files: File[]) {
    void upload.run(files, async (file, progress) => {
      if (!isDocument({ name: file.name, mimeType: file.type, category: selectedCategory })) {
        throw new Error("Voeg afbeeldingen toe bij Foto’s of op het moodboard.");
      }
      const form = new FormData();
      form.set("file", file);
      form.set("vendorBookingId", wvId);
      form.set("category", selectedCategory);
      const result = await uploadForm<{ document: Doc }>(`/api/weddings/${weddingId}/files`, form, progress);
      return result.document;
    }, async documents => {
      setDocs(current => [...documents, ...current]);
    });
  }

  async function handleDelete(id: string) {
    if (!await dreamDayDialog("Bestand verwijderen?")) return;
    const res = await fetch(`/api/documents/${id}`, { method: "DELETE" });
    if (res.ok) setDocs(prev => prev.filter(d => d.id !== id));
  }

  return (
    <div className="card" style={{ padding: "1.5rem" }}>
      <div className="ddp-module-heading">
        <div>
          <h3 className="text-sm font-semibold" style={{ color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
            <FileText className="inline w-4 h-4 mr-1" style={{ verticalAlign: "middle" }} />
            Bestanden
          </h3>
          <p style={{ fontSize: "var(--text-sm)", color: "var(--muted)", marginTop: "2px" }}>Bewaar afspraken, inspiratie en documenten voor deze bruiloft.</p>
        </div>
        <Link href={`/weddings/${weddingId}/files`} style={{ fontSize: "var(--text-base)", color: "var(--primary)", textDecoration: "none" }}>Alles →</Link>
      </div>

      {canUpload && (
        <div style={{ display: "flex", gap: "var(--space-3)", alignItems: "center", marginBottom: "var(--space-6)", flexWrap: "wrap" }}>
          <select
            value={selectedCategory}
            onChange={e => setSelectedCategory(e.target.value)}
            style={{ padding: "0.375rem 0.625rem", borderRadius: "0.375rem", border: "1px solid var(--border)", fontSize: "var(--text-md)", background: "white" }}
          >
            {CATEGORIES.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
          </select>
          <UploadZone accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.odt,.ods,.zip" label="Bestanden kiezen" onFiles={handleUpload} state={upload.state} />
        </div>
      )}

      {docs.length === 0 ? (
        <p style={{ fontSize: "var(--text-md)", color: "var(--muted)", fontStyle: "italic" }}>Nog geen bestanden gedeeld.</p>
      ) : (
        <div style={{ display: "grid", gap: "var(--space-3)" }}>
          {docs.map(doc => (
            <div key={doc.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0.625rem 0.75rem", background: "var(--blush-soft)", borderRadius: "0.5rem", gap: "var(--space-5)" }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: "var(--text-md)", fontWeight: 500, color: "var(--charcoal)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {doc.name}
                </div>
                <div style={{ fontSize: "var(--text-sm)", color: "var(--muted)" }}>
                  {CATEGORY_LABELS[doc.category] ?? doc.category} · {fmtSize(doc.fileSize)}
                </div>
              </div>
              <div style={{ display: "flex", gap: "var(--space-3)", alignItems: "center", flexShrink: 0 }}>
                <a
                  href={`/api/weddings/${weddingId}/files/${doc.id}?download=1`}
                  style={{ fontSize: "var(--text-base)", color: "var(--primary)", textDecoration: "none", fontWeight: 600 }}
                >
                  ↓
                </a>
                {(isPlanner || isVendor) && (
                  <button onClick={() => handleDelete(doc.id)} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--muted)", display: "flex", padding: "2px" }}>
                    <X size={14} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
