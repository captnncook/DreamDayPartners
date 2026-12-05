"use client";

import { useDreamDayDialog } from "@/components/DreamDayDialogs";
import { useState, useEffect, useCallback } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Palette, ClipboardList, Receipt, FileSignature, FolderOpen, Image as ImageIcon, FileText, File, X } from "lucide-react";
import { SkeletonCard } from "@/components/Skeleton";
import UploadZone, { useFileUpload, uploadForm, UploadFeedback } from "@/components/UploadZone";
import { useLang } from "@/components/LangProvider";

type Document = {
  id: string;
  name: string;
  fileKey: string;
  mimeType: string;
  fileSize: number;
  category: string;
  visibility: string;
  createdAt: string;
  uploader: { id: string; name: string; role: string };
};

function FileIcon({ mimeType, className, style }: { mimeType: string; className?: string; style?: React.CSSProperties }) {
  if (mimeType.startsWith("image/")) return <ImageIcon className={className} style={style} />;
  if (mimeType === "application/pdf") return <FileText className={className} style={style} />;
  if (mimeType.includes("word") || mimeType.includes("document")) return <FileText className={className} style={style} />;
  return <File className={className} style={style} />;
}

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(iso: string) {
  return new Intl.DateTimeFormat("nl-NL", { day: "numeric", month: "short", year: "numeric" }).format(new Date(iso));
}

export default function FilesPage() {
  const dreamDayDialog = useDreamDayDialog();
  const { t } = useLang();
  const tf = t.files;
  const CATEGORIES = [
    { value: "all", label: tf.categories.all, Icon: FolderOpen },
    { value: "inspiratie", label: tf.categories.inspiratie, Icon: Palette },
    { value: "offerte", label: tf.categories.offerte, Icon: ClipboardList },
    { value: "factuur", label: tf.categories.factuur, Icon: Receipt },
    { value: "contract", label: tf.categories.contract, Icon: FileSignature },
    { value: "overig", label: tf.categories.overig, Icon: FolderOpen },
  ];
  const { id } = useParams<{ id: string }>();
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState("all");
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});
  const [showUpload, setShowUpload] = useState(false);
  const upload = useFileUpload();
  const [form, setForm] = useState({ name: "", category: "inspiratie" });
  const [selected, setSelected] = useState<File[]>([]);

  const load = useCallback(async () => {
    const res = await fetch(`/api/weddings/${id}/files`);
    const data = await res.json();
    setDocuments(data.documents ?? []);
    setLoading(false);
  }, [id]);

  useEffect(() => { load(); }, [load]);

  async function handleUpload(event: React.FormEvent) {
    event.preventDefault();
    let saved = 0;
    const success = await upload.run(selected, async (file, progress) => {
      const body = new FormData();
      body.set("file", file);
      body.set("category", form.category);
      if (selected.length === 1 && form.name.trim()) body.set("name", form.name.trim());
      const result = await uploadForm<{ document: Document }>(`/api/weddings/${id}/files`, body, progress);
      return result.document;
    }, documents => {
      saved = documents.length;
      setDocuments(current => [...documents, ...current]);
    });
    if (saved) setSelected([]);
    if (success) {
      setForm({ name: "", category: "inspiratie" });
      setShowUpload(false);
    }
  }

  async function handleDownload(doc: Document) {
    const res = await fetch(`/api/weddings/${id}/files/${doc.id}`);
    const data = await res.json();
    if (data.url) window.open(data.url, "_blank");
  }

  async function handleDelete(doc: Document) {
    if (!await dreamDayDialog(tf.confirmDelete.replace("{name}", doc.name))) return;
    const response = await fetch(`/api/weddings/${id}/files/${doc.id}`, { method: "DELETE" });
    if (!response.ok) return;
    setDocuments((prev) => prev.filter((d) => d.id !== doc.id));
  }

  const filtered = documents.filter((d) => activeCategory === "all" || d.category === activeCategory);

  async function loadSignedUrlsForImages(docs: Document[]) {
    const images = docs.filter(d => d.mimeType.startsWith("image/") && !signedUrls[d.id]);
    await Promise.all(images.map(async (doc) => {
      const res = await fetch(`/api/weddings/${id}/files/${doc.id}`);
      const data = await res.json();
      if (data.url) setSignedUrls(prev => ({ ...prev, [doc.id]: data.url }));
    }));
  }

  if (loading) return <div className="p-8 max-w-5xl mx-auto"><div className="grid grid-cols-2 md:grid-cols-3 gap-4">{Array.from({length:6}).map((_,i)=><SkeletonCard key={i} rows={3}/>)}</div></div>;

  return (
    <div className="p-8 max-w-5xl mx-auto">
      {/* Header */}
      <div className="mb-6">
        <Link href={`/weddings/${id}`} className="text-sm" style={{ color: "var(--gold-deep)", fontWeight: 600 }}>{tf.back}</Link>
        <div className="flex items-center justify-between mt-4">
          <div>
            <h1 className="ddp-display" style={{ letterSpacing: "-0.01em", color: "var(--foreground)" }}>{tf.title}</h1>
            <p className="text-sm mt-0.5" style={{ color: "var(--muted)" }}>
              {tf.subtitle}
            </p>
          </div>
          <button disabled={upload.state?.busy} onClick={() => setShowUpload(!showUpload)} className="ddp-btn-primary">
            {showUpload ? tf.cancel : tf.addFile}
          </button>
        </div>
      </div>

      {/* Upload form */}
      {showUpload ? (
        <form onSubmit={handleUpload} className="ddp-card mb-6 grid gap-4">
          <h3 className="dash-section-title">{tf.uploadFormTitle}</h3>
          <UploadZone accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.odt,.ods" label="Bestanden kiezen" selection={selected}
            onFiles={files => { setSelected(files); setForm(current => ({ ...current, name: "" })); }} state={upload.state} />
          <div className="grid gap-3 sm:grid-cols-2">
            {selected.length === 1 && <label className="text-sm">{tf.nameLabel}
              <input value={form.name} onChange={event => setForm(current => ({ ...current, name: event.target.value }))} placeholder={selected[0].name} className="ddp-input" />
            </label>}
            <label className="text-sm">{tf.categoryLabel}
              <select value={form.category} onChange={event => setForm(current => ({ ...current, category: event.target.value }))} className="ddp-select">
                {CATEGORIES.filter(category => category.value !== "all").map(category => <option key={category.value} value={category.value}>{category.label}</option>)}
              </select>
            </label>
          </div>
          <button type="submit" className="ddp-btn-primary justify-self-start" disabled={!selected.length || upload.state?.busy}>{tf.uploadSubmit}</button>
        </form>
      ) : <div className="mb-4"><UploadFeedback state={upload.state} /></div>}

      {/* Category filter */}
      <div className="flex gap-2 flex-wrap mb-6">
        {CATEGORIES.map((cat) => (
          <button
            key={cat.value}
            onClick={() => setActiveCategory(cat.value)}
            className="px-3 py-1.5 rounded-full text-xs font-medium transition-colors"
            style={{
              background: activeCategory === cat.value ? "var(--primary)" : "var(--accent)",
              color: activeCategory === cat.value ? "white" : "var(--foreground)",
            }}
          >
            {cat.label}
            {cat.value === "all"
              ? ` (${documents.length})`
              : ` (${documents.filter((d) => d.category === cat.value).length})`}
          </button>
        ))}
      </div>

      {/* Files grid */}
      {filtered.length === 0 ? (
        <div className="ddp-card text-center py-16" style={{ color: "var(--muted)" }}>
          <div className="flex justify-center mb-3"><FolderOpen className="w-10 h-10" style={{ color: "var(--accent-dark)" }} /></div>
          <h2 className="font-semibold text-lg mb-2">{tf.noFilesTitle}</h2>
          <p className="text-sm mb-4">
            {activeCategory === "all"
              ? tf.noFilesAll
              : tf.noFilesCategory.replace("{category}", (CATEGORIES.find((c) => c.value === activeCategory)?.label ?? "").toLowerCase())}
          </p>
          <button onClick={() => setShowUpload(true)} className="ddp-btn-primary">
            {tf.uploadFirst}
          </button>
        </div>
      ) : (
        <div className={activeCategory === "inspiratie" ? "columns-2 md:columns-3 gap-4 space-y-4" : "grid grid-cols-2 md:grid-cols-3 gap-4"}>
          {filtered.map((doc) => {
            const isImage = doc.mimeType.startsWith("image/");
            const catInfo = CATEGORIES.find((c) => c.value === doc.category);
            const previewUrl = signedUrls[doc.id];
            if (isImage && !previewUrl) loadSignedUrlsForImages([doc]);
            return (
              <div key={doc.id} className={`ddp-card p-0 overflow-hidden group ${activeCategory === "inspiratie" ? "break-inside-avoid mb-4" : ""}`}>
                {/* Preview area */}
                <div
                  className="flex items-center justify-center cursor-pointer"
                  style={{ background: "var(--accent)", minHeight: activeCategory === "inspiratie" && isImage ? undefined : "8rem" }}
                  onClick={() => handleDownload(doc)}
                >
                  {isImage && previewUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={previewUrl} alt={doc.name} style={{ width: "100%", display: "block", objectFit: "cover" }} />
                  ) : (
                    <div className="h-32 flex items-center justify-center w-full">
                      <FileIcon mimeType={doc.mimeType} className="w-12 h-12" style={{ color: "var(--primary)" }} />
                    </div>
                  )}
                </div>

                {/* Info */}
                <div className="p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate" title={doc.name}>{doc.name}</div>
                      <div className="flex items-center gap-2 mt-1 flex-wrap">
                        <span style={{ fontSize: "var(--text-xs)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--muted)" }}>
                          {catInfo?.label ?? doc.category}
                        </span>
                        <span className="text-xs" style={{ color: "var(--muted)" }}>{formatSize(doc.fileSize)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between mt-3 pt-2 border-t" style={{ borderColor: "var(--border)" }}>
                    <div className="text-xs" style={{ color: "var(--muted)" }}>
                      <div>{doc.uploader.name}</div>
                      <div>{formatDate(doc.createdAt)}</div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleDownload(doc)}
                        className="text-xs px-2 py-1 rounded-md transition-colors hover:opacity-80"
                        style={{ background: "var(--accent)", color: "var(--primary)" }}
                        title={tf.downloadTooltip}
                      >
                        ↓
                      </button>
                      <button
                        onClick={() => handleDelete(doc)}
                        className="text-xs px-2 py-1 rounded-md transition-colors hover:opacity-80"
                        style={{ background: "var(--danger-bg)", color: "var(--danger)" }}
                        title={tf.deleteTooltip}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
