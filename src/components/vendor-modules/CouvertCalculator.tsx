"use client";

import type { GuestSummary } from "@/lib/wedding-guests";
import { Calculator } from "lucide-react";

interface Guest {
  id: string;
  name: string;
  dietary?: string | null;
  allergies?: string | null;
  rsvpStatus: string;
  side: string;
}

interface Props {
  guests: Guest[];
  guestSummary?: GuestSummary | null;
  intakeData: Record<string, unknown>;
}

export default function CouvertCalculator({ guests, intakeData, guestSummary }: Props) {
  const confirmed = guests.filter(g => g.rsvpStatus === "confirmed");
  const pending = guests.filter(g => g.rsvpStatus === "pending" || g.rsvpStatus === "invited");
  const total = guestSummary?.total ?? guests.length;
  const confirmedCount = guestSummary?.confirmed ?? confirmed.length;

  // Price per person from menu builder if available
  const menuSections = intakeData.menuSections as Array<{ courses: Array<{ pricePerPerson?: number }> }> | undefined;
  const prices: number[] = [];
  menuSections?.forEach(s => s.courses.forEach(c => { if (c.pricePerPerson != null) prices.push(c.pricePerPerson); }));
  const totalMenuPpp = prices.length > 0 ? prices.reduce((a, b) => a + b, 0) : null;

  const dietaryMap: Record<string, number> = {};
  for (const g of confirmed) {
    if (g.dietary?.trim()) {
      const d = g.dietary.trim().toLowerCase();
      dietaryMap[d] = (dietaryMap[d] ?? 0) + 1;
    }
  }

  const withAllergies = confirmed.filter(g => g.allergies?.trim());

  const euro = (n: number) => new Intl.NumberFormat("nl-NL", { style: "currency", currency: "EUR" }).format(n);

  return (
    <div className="ddp-card">
      <div className="flex items-center gap-2 mb-4">
        <Calculator className="w-4 h-4" style={{ color: "var(--primary)" }} />
        <h3 className="font-semibold text-sm">Couvert-calculator</h3>
      </div>

      <div style={{ display: "flex", gap: "var(--space-8)", marginBottom: "var(--space-6)", flexWrap: "wrap" }}>
        {[
          { label: "Bevestigd", value: confirmedCount },
          { label: "In afwachting", value: guestSummary?.pending ?? pending.length },
          { label: "Totaal uitgenodigd", value: total },
        ].map(({ label, value }) => (
          <div key={label}>
            <div style={{ fontSize: "var(--text-5xl)", fontWeight: 700, color: "var(--foreground)" }}>{value}</div>
            <div style={{ fontSize: "var(--text-xs)", color: "var(--muted)", marginTop: "2px" }}>{label}</div>
          </div>
        ))}
      </div>

      {totalMenuPpp != null && confirmedCount > 0 && (
        <div style={{ padding: "0.75rem 0", marginBottom: "var(--space-6)", borderTop: "1px solid var(--border)" }}>
          <div style={{ fontSize: "var(--text-base)", color: "var(--muted)", marginBottom: "var(--space-1)" }}>Geschatte totaalprijs (op basis van menu)</div>
          <div style={{ fontSize: "var(--text-3xl)", fontWeight: 700, color: "var(--foreground)" }}>{euro(totalMenuPpp * confirmedCount)}</div>
          <div style={{ fontSize: "var(--text-sm)", color: "var(--muted)", marginTop: "2px" }}>{euro(totalMenuPpp)} p.p. × {confirmedCount} bevestigde gasten</div>
        </div>
      )}

      {withAllergies.length > 0 && (
        <div style={{ marginBottom: "var(--space-6)" }}>
          <div style={{ fontSize: "var(--text-base)", fontWeight: 700, color: "var(--gold-deep)", marginBottom: "var(--space-3)" }}>
            Allergieën — let hierop bij het opdienen
          </div>
          <div style={{ borderTop: "1px solid var(--border)" }}>
            {withAllergies.map(g => (
              <div key={g.id} className="dash-row" style={{ padding: "0.5rem 0" }}>
                <span style={{ color: "var(--foreground)", fontWeight: 600, flex: 1 }}>{g.name}</span>
                <span style={{ fontWeight: 700, color: "var(--gold-deep)", textAlign: "right" }}>{g.allergies}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {Object.keys(dietaryMap).length > 0 && (
        <div>
          <div style={{ fontSize: "var(--text-base)", fontWeight: 600, color: "var(--foreground)", marginBottom: "var(--space-3)" }}>Dieetwensen (voorkeur, bevestigde gasten)</div>
          <div style={{ borderTop: "1px solid var(--border)" }}>
            {Object.entries(dietaryMap).sort((a, b) => b[1] - a[1]).map(([diet, count]) => (
              <div key={diet} className="dash-row" style={{ padding: "0.5rem 0" }}>
                <span style={{ color: "var(--foreground)", textTransform: "capitalize", flex: 1 }}>{diet}</span>
                <span style={{ fontWeight: 700, color: "var(--gold-deep)" }}>{count}×</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {confirmedCount === 0 && (
        <p style={{ fontSize: "var(--text-md)", color: "var(--muted)", fontStyle: "italic" }}>Nog geen bevestigde gasten. De calculator wordt automatisch bijgewerkt.</p>
      )}
    </div>
  );
}
