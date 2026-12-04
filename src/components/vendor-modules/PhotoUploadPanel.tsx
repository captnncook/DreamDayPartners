"use client";
import { useDreamDayDialog } from "@/components/DreamDayDialogs";
import { useState, useRef, useEffect } from "react";
import { Upload, X, Camera } from "lucide-react";

function PhotoCard({ fileKey, children }: { fileKey: string; children: React.ReactNode }) {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/files/url?key=${encodeURIComponent(fileKey)}`)
      .then(r => r.ok ? r.json() : null)
      .then(d => d?.url && setSrc(d.url))
      .catch(() => {});
  }, [fileKey]);

  return (
    <div style={{ position: "relative", aspectRatio: "1", background: "#f0ebe8", overflow: "hidden" }}>
      {src
        ? <img src={src} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        : <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}><Camera size={20} style={{ color: "var(--muted)" }} /></div>
      }
      {children}
    </div>
  );
}

const CATEGORIES = [
  { key: "bruidsboeket", label: "Bruidsboeket" },
  { key: "corsages", label: "Corsages" },
  { key: "ceremonie", label: "Ceremonie" },
  { key: "diner", label: "Diner" },
  { key: "overig", label: "Overig" },
];

interface Photo {
  id: string;
  url: string;
  category: string;
  caption: string;
}

interface Props {
  intakeData: Record<string, unknown>;
  onUpdate: (data: Record<string, unknown>) => Promise<boolean>;
  isVendor: boolean;
  isPlanner: boolean;
  weddingId: string;
  wvId: string;
}

export default function PhotoUploadPanel({ intakeData, onUpdate, isVendor, isPlanner, weddingId, wvId }: Props) {
  const dreamDayDialog = useDreamDayDialog();
  const photos: Photo[] = Array.isArray(intakeData["photos"]) ? (intakeData["photos"] as Photo[]) : [];
  const [captions, setCaptions] = useState<Record<string, string>>({});
  const [uploading, setUploading] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState("bruidsboeket");
  const fileRef = useRef<HTMLInputElement>(null);

  const canEdit = isVendor || isPlanner;

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);

    const formData = new FormData();
    formData.append("file", file);
    formData.append("vendorBookingId", wvId);
    formData.append("weddingId", weddingId);
    formData.append("category", "vendor-photo");

    try {
      const res = await fetch(`/api/weddings/${weddingId}/files`, { method: "POST", body: formData });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        void dreamDayDialog(err.error ?? "Upload mislukt", false);
        return;
      }
      const { document: uploaded } = await res.json();
      const newPhoto: Photo = {
        id: uploaded.id,
        url: uploaded.fileKey,
        category: selectedCategory,
        caption: "",
      };
      await savePhotos([...photos, newPhoto]);
    } catch {
      void dreamDayDialog("De foto kon niet worden opgeslagen.", false);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function savePhotos(next: Photo[]) {
    const saved = await onUpdate({ photos: next }).catch(() => false);
    if (!saved) void dreamDayDialog("De foto kon niet worden opgeslagen.", false);
    return saved;
  }

  async function updateCaption(id: string) {
    if (captions[id] === undefined) return;
    if (await savePhotos(photos.map(photo => photo.id === id ? { ...photo, caption: captions[id] } : photo))) {
      setCaptions(current => {
        const next = { ...current };
        if (next[id] === captions[id]) delete next[id];
        return next;
      });
    }
  }

  function updateCategory(id: string, category: string) {
    void savePhotos(photos.map(photo => photo.id === id ? { ...photo, category } : photo));
  }

  async function removePhoto(id: string) {
    if (!await dreamDayDialog("Foto verwijderen?")) return;
    await savePhotos(photos.filter(photo => photo.id !== id));
  }

  return (
    <div className="card" style={{ padding: "1.5rem" }}>
      <div className="ddp-module-heading">
        <div>
          <h3 className="text-sm font-semibold" style={{ color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
            <Camera className="inline w-4 h-4 mr-1" style={{ verticalAlign: "middle" }} />
            Foto&apos;s
          </h3>
          <p style={{ fontSize: "var(--text-sm)", color: "var(--muted)", marginTop: "2px" }}>Upload per categorie je werkfoto&apos;s of referentiefoto&apos;s voor dit onderdeel.</p>
        </div>
      </div>

      {canEdit && (
        <div style={{ display: "flex", gap: "var(--space-3)", alignItems: "center", marginBottom: "var(--space-6)", flexWrap: "wrap" }}>
          <select
            aria-label="Categorie voor nieuwe foto"
            value={selectedCategory}
            onChange={e => setSelectedCategory(e.target.value)}
            style={{ padding: "0.375rem 0.625rem", borderRadius: "0.375rem", border: "1px solid var(--border)", fontSize: "var(--text-md)", background: "white" }}
          >
            {CATEGORIES.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
          </select>
          <button
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            style={{ display: "inline-flex", alignItems: "center", gap: "var(--space-2)", padding: "0.375rem 0.875rem", borderRadius: "0.5rem", background: "var(--primary)", color: "white", border: "none", cursor: "pointer", fontSize: "var(--text-base)", fontWeight: 600 }}
          >
            <Upload size={14} />
            {uploading ? "Uploaden..." : "Foto uploaden"}
          </button>
          <input ref={fileRef} type="file" accept="image/*" onChange={handleUpload} style={{ display: "none" }} />
        </div>
      )}

      {photos.length === 0 && (
        <p style={{ fontSize: "var(--text-md)", color: "var(--muted)", fontStyle: "italic" }}>Nog geen foto&apos;s geüpload.</p>
      )}

      {CATEGORIES.filter(c => photos.some(p => p.category === c.key)).map(cat => (
        <div key={cat.key} style={{ marginBottom: "var(--space-7)" }}>
          <div style={{ fontSize: "var(--text-sm)", fontWeight: 700, color: "var(--primary)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "var(--space-3)" }}>
            {cat.label}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: "var(--space-4)" }}>
            {photos.filter(p => p.category === cat.key).map(photo => (
              <div key={photo.id} style={{ borderRadius: "0.625rem", overflow: "hidden", border: "1px solid var(--border)", background: "var(--blush-soft)" }}>
                <PhotoCard fileKey={photo.url}>
                  {canEdit && (
                    <button aria-label="Foto verwijderen" onClick={() => removePhoto(photo.id)}
                      style={{ position: "absolute", top: "0.25rem", right: "0.25rem", background: "rgba(0,0,0,0.5)", border: "none", borderRadius: "9999px", color: "white", cursor: "pointer", padding: "0.125rem", display: "flex" }}>
                      <X size={12} />
                    </button>
                  )}
                </PhotoCard>
                <div style={{ padding: "0.375rem" }}>
                  {canEdit ? (
                    <>
                      <select
                        aria-label="Fotocategorie wijzigen"
                        value={photo.category}
                        onChange={e => updateCategory(photo.id, e.target.value)}
                        style={{ width: "100%", fontSize: "var(--text-xs)", padding: "0.2rem", borderRadius: "0.25rem", border: "1px solid var(--border)", background: "white", marginBottom: "var(--space-1)" }}
                      >
                        {CATEGORIES.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
                      </select>
                      <input
                        placeholder="Opmerking..."
                        value={captions[photo.id] ?? photo.caption}
                        onChange={e => setCaptions(current => ({ ...current, [photo.id]: e.target.value }))}
                        onBlur={() => void updateCaption(photo.id)}
                        style={{ width: "100%", fontSize: "var(--text-xs)", padding: "0.2rem 0.375rem", borderRadius: "0.25rem", border: "1px solid var(--border)", background: "white", boxSizing: "border-box" }}
                      />
                    </>
                  ) : photo.caption ? (
                    <p style={{ fontSize: "var(--text-xs)", color: "var(--muted)" }}>{photo.caption}</p>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
