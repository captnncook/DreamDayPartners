"use client";

import { useRemoveIntakeItem } from "./IntakeRemoval";
import { useUndoRemoval } from "@/components/UndoRemoval";

import UploadZone, { uploadForm, useFileUpload } from "@/components/UploadZone";
import { useDreamDayDialog } from "@/components/DreamDayDialogs";
import { useState, useEffect } from "react";
import { Palette, ExternalLink, X, Image as ImageIcon } from "lucide-react";

interface MoodboardPhoto {
  id: string;
  fileKey: string;
}

function MoodboardPhotoCard({ photo, onRemove, canEdit }: { photo: MoodboardPhoto; onRemove: () => void; canEdit: boolean }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    fetch(`/api/files/url?key=${encodeURIComponent(photo.fileKey)}`)
      .then(r => r.ok ? r.json() : null)
      .then(d => d?.url && setSrc(d.url))
      .catch(() => {});
  }, [photo.fileKey]);

  return (
    <div style={{ position: "relative", aspectRatio: "1", borderRadius: "0.5rem", overflow: "hidden", background: "var(--color-blush-soft, #f0ebe8)" }}>
      {src
        ? <img src={src} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        : <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}><ImageIcon size={18} style={{ color: "var(--muted)" }} /></div>
      }
      {canEdit && (
        <button onClick={onRemove} type="button"
          style={{ position: "absolute", top: "0.25rem", right: "0.25rem", background: "rgba(0,0,0,0.5)", border: "none", borderRadius: "9999px", color: "white", cursor: "pointer", padding: "0.125rem", display: "flex" }}>
          <X size={12} />
        </button>
      )}
    </div>
  );
}

interface Props {
  intakeData: Record<string, unknown>;
  onUpdate: (data: Record<string, unknown>, appendPhotos?: "photos" | "moodboardPhotos") => Promise<boolean>;
  isVendor: boolean;
  isPlanner?: boolean;
  weddingId: string;
  wvId: string;
  editorName?: string;
  editorIsVendor?: boolean;
}

export default function MoodboardUploader({ intakeData, onUpdate, isVendor, isPlanner, weddingId, wvId, editorName, editorIsVendor }: Props) {
  const dreamDayDialog = useDreamDayDialog();
  const canEdit = isVendor || isPlanner;
  const moodboardUrl = intakeData?.moodboardUrl as string | undefined;
  const moodboardNotes = intakeData?.moodboardNotes as string | undefined;
  const moodboardEditedBy = intakeData?.moodboardEditedBy as string | undefined;
  const photos: MoodboardPhoto[] = Array.isArray(intakeData?.moodboardPhotos) ? (intakeData.moodboardPhotos as MoodboardPhoto[]) : [];
  const [editing, setEditing] = useState(false);
  const [url, setUrl] = useState(moodboardUrl ?? "");
  const [notes, setNotes] = useState(moodboardNotes ?? "");
  const upload = useFileUpload();

  // Zonder attributie kon niet gezien worden of het bruidspaar of de
  // leverancier het moodboard had gevuld — nu vastgelegd bij elke wijziging.
  const editorLabel = editorName?.trim() || (editorIsVendor ? "de leverancier" : "het bruidspaar");

  function save() {
    onUpdate({ moodboardUrl: url.trim(), moodboardNotes: notes.trim(), moodboardEditedBy: editorLabel });
    setEditing(false);
  }

  function handleUpload(files: File[]) {
    void upload.run(files, async (file, progress) => {
      const form = new FormData();
      form.set("file", file);
      form.set("vendorBookingId", wvId);
      form.set("category", "moodboard-photo");
      const result = await uploadForm<{ document: { id: string; fileKey: string } }>(`/api/weddings/${weddingId}/files`, form, progress);
      return result.document;
    }, async documents => {
      const photosToAdd = documents.map(doc => ({ id: doc.id, fileKey: doc.fileKey }));
      if (!await onUpdate({ moodboardPhotos: photosToAdd, moodboardEditedBy: editorLabel }, "moodboardPhotos")) throw new Error("De foto’s konden niet worden opgeslagen.");
    });
  }

  const removeItem = useRemoveIntakeItem();
  const removal = useUndoRemoval("MoodboardUploader", async (id: string) => {
    await removeItem("moodboardPhotos", id);
  });

  async function removePhoto(id: string) {
    if (!await dreamDayDialog("Foto verwijderen?")) return;
    removal.remove(id, "Foto", id);
  }

  const hasContent = moodboardUrl || moodboardNotes || photos.length > 0;

  return (
    <div className="ddp-card" style={{ padding: "1.5rem" }}>
      <div className="ddp-module-heading">
        <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)" }}>
          <Palette className="w-4 h-4" style={{ color: "var(--primary)" }} />
          <h3 className="text-sm font-semibold" style={{ color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>Moodboard & Stijl</h3>
        </div>
        {canEdit && (
          <button onClick={() => setEditing(!editing)} style={{ fontSize: "var(--text-base)", color: "var(--primary)", background: "none", border: "none", cursor: "pointer" }}>
            {editing ? "Annuleren" : hasContent ? "Bewerken" : "Toevoegen"}
          </button>
        )}
      </div>

      {editing ? (
        <div style={{ display: "grid", gap: "var(--space-5)" }}>
          <div>
            <label style={{ fontSize: "var(--text-sm)", color: "var(--muted)", display: "block", marginBottom: "var(--space-1)" }}>
              Link naar moodboard (Pinterest, Canva, Google Foto&apos;s…)
            </label>
            <input
              type="url"
              value={url}
              onChange={e => setUrl(e.target.value)}
              placeholder="https://www.pinterest.com/…"
              style={{ width: "100%", padding: "0.5rem 0.75rem", borderRadius: "0.5rem", border: "1px solid var(--border)", fontSize: "var(--text-md)", background: "white", color: "var(--foreground)" }}
            />
          </div>
          <div>
            <label style={{ fontSize: "var(--text-sm)", color: "var(--muted)", display: "block", marginBottom: "var(--space-1)" }}>
              Notities / stijlomschrijving
            </label>
            <textarea
              value={notes}
              onChange={e => setNotes(e.target.value)}
              rows={3}
              placeholder="Bijv. romantisch, luchtig, veel bloemen, blush tinten…"
              style={{ width: "100%", padding: "0.5rem 0.75rem", borderRadius: "0.5rem", border: "1px solid var(--border)", fontSize: "var(--text-md)", background: "white", color: "var(--foreground)", resize: "vertical" }}
            />
          </div>
          <div>
            <label style={{ fontSize: "var(--text-sm)", color: "var(--muted)", display: "block", marginBottom: "var(--space-2)" }}>
              Losse foto&apos;s
            </label>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(90px, 1fr))", gap: "var(--space-3)", marginBottom: "var(--space-3)" }}>
              {photos.filter(row => !removal.hidden.has(row.id)).map(p => (
                <MoodboardPhotoCard key={p.id} photo={p} canEdit onRemove={() => removePhoto(p.id)} />
              ))}
            </div>
          <UploadZone accept="image/*,.heic,.heif" label="Foto’s kiezen" onFiles={handleUpload} state={upload.state} />
          </div>
          <p style={{ fontSize: "var(--text-xs)", color: "var(--muted)" }}>
            Wordt ingevuld door het bruidspaar of de planner, ter voorbereiding voor deze leverancier.
          </p>
          <button
            onClick={save}
            disabled={upload.state?.busy}
            style={{ padding: "0.5rem 1rem", borderRadius: "0.5rem", background: "var(--primary)", color: "white", border: "none", cursor: "pointer", fontSize: "var(--text-md)", fontWeight: 600, width: "fit-content" }}
          >
            Opslaan
          </button>
        </div>
      ) : hasContent ? (
        <div style={{ display: "grid", gap: "var(--space-5)" }}>
          {photos.length > 0 && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(90px, 1fr))", gap: "var(--space-3)" }}>
              {photos.filter(row => !removal.hidden.has(row.id)).map(p => (
                <MoodboardPhotoCard key={p.id} photo={p} canEdit={false} onRemove={() => {}} />
              ))}
            </div>
          )}
          {moodboardUrl && (
            <a href={moodboardUrl} target="_blank" rel="noopener noreferrer"
              style={{ display: "inline-flex", alignItems: "center", gap: "var(--space-2)", fontSize: "var(--text-md)", color: "var(--primary)", fontWeight: 600 }}>
              <ExternalLink className="w-4 h-4" /> Moodboard bekijken
            </a>
          )}
          {moodboardNotes && (
            <p style={{ fontSize: "var(--text-md)", color: "var(--foreground)", lineHeight: 1.6, background: "var(--color-blush-soft)", padding: "0.75rem", borderRadius: "0.5rem", margin: 0 }}>
              {moodboardNotes}
            </p>
          )}
          {moodboardEditedBy && (
            <p style={{ fontSize: "var(--text-xs)", color: "var(--muted)", margin: 0 }}>Ingevuld door {moodboardEditedBy}</p>
          )}
        </div>
      ) : (
        <p style={{ fontSize: "var(--text-md)", color: "var(--muted)", fontStyle: "italic" }}>
          {canEdit
            ? "Voeg een moodboard-link of stijlomschrijving toe als referentie voor de sessie."
            : "Nog geen moodboard gedeeld."}
        </p>
      )}
    </div>
  );
}
