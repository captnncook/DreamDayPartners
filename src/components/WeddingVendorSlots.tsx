"use client";

import { useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { VENDOR_CATEGORY_VALUES } from "@/lib/registration-categories";
import { useLang } from "./LangProvider";

export default function WeddingVendorSlots({ weddingId, linked, initialHidden }: {
  weddingId: string; linked: string[]; initialHidden: string[];
}) {
  const { t } = useLang();
  const [hidden, setHidden] = useState(initialHidden);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const categories = VENDOR_CATEGORY_VALUES.filter(category => !linked.includes(category));
  const options = categories.filter(category => !hidden.includes(category));
  const excluded = categories.filter(category => hidden.includes(category));

  async function change(category: string, value: boolean) {
    setSaving(true);
    setError("");
    try {
      const response = await fetch(`/api/weddings/${weddingId}/vendor-categories`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category, hidden: value }),
      });
      if (!response.ok) throw new Error();
      const { hiddenVendorCategories } = await response.json();
      setHidden(hiddenVendorCategories);
    } catch { setError("De keuze kon niet worden opgeslagen."); }
    finally { setSaving(false); }
  }

  return (
    <div className="mt-4">
      {options.length > 0 && <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {options.map(category => {
          const label = t.vendorCatalog.categories[category];
          return (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-border px-3 py-1" key={category}>
              <Link href={`/leveranciers?category=${category}`} className="min-w-0 flex-1 py-2 text-sm">{label}</Link>
              <button type="button" className="ddp-icon-button" disabled={saving} aria-label={`Verberg ${label}`} onClick={() => void change(category, true)}><X size={15} /></button>
            </div>
          );
        })}
      </div>}
      {excluded.length > 0 && (
        <details className="mt-3 text-sm text-muted">
          <summary className="cursor-pointer">Verborgen leverancierssoorten ({excluded.length})</summary>
          <div className="mt-2 flex flex-wrap gap-2">
            {excluded.map(category => <button key={category} type="button" className="ddp-btn-secondary" disabled={saving} onClick={() => void change(category, false)}>{t.vendorCatalog.categories[category]} terugzetten</button>)}
          </div>
        </details>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
    </div>
  );
}
