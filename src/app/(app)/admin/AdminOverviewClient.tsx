"use client";

import { useUndoRemoval } from "@/components/UndoRemoval";

import { useState } from "react";
import { MessageSquare } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useDreamDayDialog } from "@/components/DreamDayDialogs";
import { useLang } from "@/components/LangProvider";
import BulkVendorImport from "./BulkVendorImport";
import GeocodeVendors from "./GeocodeVendors";
import AdminNotes from "@/components/AdminNotes";

type WeddingRow = {
  id: string;
  title: string;
  weddingCode: string;
  ownerName: string;
  guestCount: number;
  vendorCount: number;
  lastActivityAt: string;
  inactive: boolean;
};

const activityDate = new Intl.DateTimeFormat("nl-NL", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Amsterdam" });

export default function AdminOverviewClient({
  userCount,
  weddingCount,
  vendorCount,
  weddings,
}: {
  userCount: number;
  weddingCount: number;
  vendorCount: number;
  weddings: WeddingRow[];
}) {
  const { t } = useLang();
  const ta = t.admin;
  const router = useRouter();
  const confirm = useDreamDayDialog();
  const [notesOpenId, setNotesOpenId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string>();
  const [feedback, setFeedback] = useState("");

  const removal = useUndoRemoval("AdminOverviewClient", async (wedding: WeddingRow) => {
    setDeleting(wedding.id);
    setFeedback("");
    try {
      const response = await fetch(`/api/admin/weddings/${wedding.id}`, { method: "DELETE" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setFeedback(result.warning ? `Bruiloft verwijderd. ${result.warning}` : "Bruiloft verwijderd.");
      router.refresh();
    } catch (issue) {
      setFeedback(issue instanceof Error ? issue.message : "De bruiloft kon niet worden verwijderd.");
      router.refresh();
    } finally { setDeleting(undefined); }
  });

  async function remove(wedding: WeddingRow) {
    if (deleting || !await confirm(`‘${wedding.title}’ en de bijbehorende gegevens definitief verwijderen?`)) return;
    removal.remove(wedding.id, wedding.title, wedding);

  }

  return (
    <div className="ddp-workspace p-8 max-w-6xl mx-auto">
      <div className="flex items-end justify-between mb-8 flex-wrap gap-3">
        <h1 className="ddp-display" style={{ letterSpacing: "-0.01em", color: "var(--foreground)" }}>{ta.pageTitle}</h1>
        <div className="flex gap-6">
          {[
            { val: userCount, label: ta.users },
            { val: weddingCount, label: ta.weddings },
            { val: vendorCount, label: ta.vendors },
          ].map(({ val, label }) => (
            <div key={label} style={{ textAlign: "right" }}>
              <span className="ddp-display" style={{ fontSize: "var(--text-4xl)", fontWeight: 700, color: "var(--foreground)", letterSpacing: "-0.01em" }}>{val}</span>
              <span style={{ display: "block", fontSize: "var(--text-2xs)", color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.07em", marginTop: "1px" }}>{label}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="mb-8">
        <BulkVendorImport />
      </div>
      <GeocodeVendors />

      <div>
        <h2 className="dash-section-title mb-1">{ta.weddings}</h2>
        {feedback && <p className="my-2 text-sm" role="status">{feedback}</p>}
        <div style={{ borderTop: "1px solid var(--border)" }}>
          {weddings.filter(w => !removal.hidden.has(w.id)).map((w) => (
            <div key={w.id}>
              <div className="dash-row flex-wrap gap-3">
                <div className="flex-1 min-w-0">
                  <Link href={`/weddings/${w.id}`} className="break-words font-medium">{w.title}</Link>
                  <div className="text-xs mt-0.5" style={{ color: "var(--muted)" }}>
                    {w.weddingCode} · {w.ownerName}
                  </div>
                </div>
                <div className="text-sm sm:w-44">
                  <div className="text-muted">Laatste activiteit</div>
                  <time dateTime={w.lastActivityAt}>{activityDate.format(new Date(w.lastActivityAt))}</time>
                  {w.inactive && <div className="text-gold-deep">Vier maanden inactief</div>}
                </div>
                <div className="text-xs text-right flex-shrink-0" style={{ color: "var(--muted)" }}>
                  <div>{ta.guestsCount.replace("{n}", String(w.guestCount))}</div>
                  <div>{ta.vendorsCountLabel.replace("{n}", String(w.vendorCount))}</div>
                </div>
                <button
                  onClick={() => setNotesOpenId(notesOpenId === w.id ? null : w.id)}
                  title="Interne notities"
                  className="p-1.5 rounded-lg hover:opacity-70 transition-opacity flex-shrink-0"
                  style={{ color: notesOpenId === w.id ? "var(--foreground)" : "var(--muted)" }}
                >
                  <MessageSquare className="w-4 h-4" />
                </button>
                {w.inactive && <button type="button" className="ddp-btn-secondary text-danger" disabled={Boolean(deleting)}
                  onClick={() => remove(w)}>{deleting === w.id ? "Verwijderen…" : "Verwijderen"}</button>}
              </div>
              {notesOpenId === w.id && (
                <div className="pb-3">
                  <AdminNotes targetType="wedding" targetId={w.id} />
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
