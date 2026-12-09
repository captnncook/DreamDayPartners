"use client";

import { useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { CATEGORY_GROUPS } from "@/lib/catalog-categories";
import { VENDOR_CATEGORY_VALUES } from "@/lib/registration-categories";
import { useLang } from "./LangProvider";

export default function WeddingVendorSlots({ weddingId, linked, initialHidden }: {
  weddingId: string; linked: string[]; initialHidden: string[];
}) {
  const { t, lang } = useLang();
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
      {options.length > 0 && <><p className="mb-4 text-sm text-muted">{lang === "en" ? "Choose a service to search the directory. Use the cross to hide a service you do not need. You can restore it below." : "Kies een leverancierssoort om in de catalogus te zoeken. Hebben jullie bijvoorbeeld geen DJ nodig? Verberg die soort met het kruisje. Je kunt jullie keuze hieronder altijd terugzetten."}</p><div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {CATEGORY_GROUPS.filter(group => options.some(c => group.types.includes(c))).map(group => <section key={group.nl}><h3 className="mb-2 text-sm">{lang === "en" ? group.en : group.nl}</h3><div className="grid gap-2">
        {options.filter(c => group.types.includes(c)).map(category => {
          const label = t.vendorCatalog.categories[category];
          return (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-border px-3 py-1" key={category}>
              <Link href={`/leveranciers?category=${category}`} className="min-w-0 flex-1 py-2 text-sm">{label}</Link>
              <button type="button" className="ddp-icon-button" disabled={saving} aria-label={`Verberg ${label}`} onClick={() => void change(category, true)}><X size={15} /></button>
            </div>
          );
        })}
        </div></section>)}
      </div></>}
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
