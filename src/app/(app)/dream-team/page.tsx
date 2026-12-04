"use client";

import VendorContactButton from "@/components/messaging/VendorContactButton";
import SpatialOverlay from "@/components/SpatialOverlay";
import { useState, useEffect } from "react";
import Link from "next/link";
import { Plus, X } from "lucide-react";
import { getVendorTypeConfig } from "@/lib/vendorTypeConfigs";
import { useLang } from "@/components/LangProvider";
import type { T } from "@/lib/i18n";

const SLOT_CATEGORIES = [
  "weddingplanner", "fotograaf", "videograaf", "trouwlocatie", "catering", "bloemist",
  "dj", "liveband", "haarstylist", "bakker", "vervoer", "decoratie",
  "fotocabine", "bruidsmode", "herenmode", "juwelier",
] as const;

type TeamMember = { vendorId: string; wvId: string; name: string; category: string; photo: string | null; description: string | null; priceFrom: number | null; priceTo: number | null; canChat: boolean };

const SHIELD_PATH = "M50 4 L92 20 L92 62 C92 88 72 108 50 118 C28 108 8 88 8 62 L8 20 Z";

function ShieldCard({
  category,
  slotLabel,
  member,
  weddingId,
  onRemove,
  t,
}: {
  category: string;
  slotLabel: string;
  member: TeamMember | undefined;
  weddingId: string | null;
  onRemove: (m: TeamMember) => void;
  t: T;
}) {
  // Bij een bevestigde leverancier gaan we naar het bruiloft-specifieke
  // dashboard (waar je bijv. de DJ-playlist of bloemist-inspiratie invult),
  // niet naar het algemene, publieke leveranciersprofiel.
  const href = member
    ? (weddingId ? `/weddings/${weddingId}/vendors/${member.wvId}` : `/leveranciers/${member.vendorId}`)
    : `/leveranciers?category=${category}`;

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "10px", position: "relative" }}>
      {/* Remove button */}
      {member && (
        <button
          onClick={() => onRemove(member)}
          title={t.dreamTeam.removeTooltip.replace("{name}", member.name)}
          style={{
            position: "absolute",
            top: 0,
            right: 0,
            zIndex: 10,
            width: "26px",
            height: "26px",
            borderRadius: "50%",
            background: "var(--danger, #dc2626)",
            color: "#fff",
            border: "none",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            boxShadow: "0 1px 4px rgba(0,0,0,0.2)",
          }}
        >
          <X style={{ width: "13px", height: "13px" }} />
        </button>
      )}

      <Link href={href} style={{ textDecoration: "none", display: "flex", flexDirection: "column", alignItems: "center", gap: "10px", width: "100%" }}>
        <div style={{ width: "100%", maxWidth: "180px", position: "relative" }}>
          <svg viewBox="0 0 100 120" style={{ width: "100%", display: "block", filter: member ? "drop-shadow(0 4px 12px rgba(0,0,0,0.15))" : "none" }}>
            <defs>
              <clipPath id={`shield-${category}`}>
                <path d={SHIELD_PATH} />
              </clipPath>
            </defs>
            <path d={SHIELD_PATH} fill={member ? "#1a1a1a" : "#f4f3f0"} stroke={member ? "var(--primary)" : "#d1cfc8"} strokeWidth="2" />

            {member ? (
              member.photo ? (
                <image
                  href={member.photo}
                  x="8" y="4" width="84" height="114"
                  clipPath={`url(#shield-${category})`}
                  preserveAspectRatio="xMidYMid slice"
                />
              ) : (
                <image
                  href="/images/logo-wit.svg"
                  x="35" y="48" width="30" height="30"
                  opacity={0.85}
                />
              )
            ) : (
              <>
                <circle cx="50" cy="62" r="18" fill="none" stroke="#c4c2bb" strokeWidth="1.5" strokeDasharray="4 3" />
                <text x="50" y="68" textAnchor="middle" dominantBaseline="middle"
                  fill="#b0ae a7" fontSize="22" fontWeight="300" fontFamily="system-ui, sans-serif">
                  <tspan fill="#aaa9a2">+</tspan>
                </text>
              </>
            )}
          </svg>
        </div>

        <div style={{ textAlign: "center", lineHeight: 1.25 }}>
          {member ? (
            <>
              <div className="break-words text-lg text-foreground">{member.name}</div>
              <div style={{ fontSize: "var(--text-xs)", color: "var(--primary)", fontWeight: 600, marginTop: "2px", textTransform: "uppercase", letterSpacing: "0.04em" }}>
                {slotLabel}
              </div>
              {member.description && <p className="my-2 line-clamp-3 break-words text-sm text-muted">{member.description}</p>}
              {member.priceFrom !== null && (
                <p className="mt-1 text-sm text-muted">
                  {t.vendorCatalog.priceFrom} €{member.priceFrom.toLocaleString("nl-NL")}
                  {member.priceTo !== null && member.priceTo > member.priceFrom && ` – €${member.priceTo.toLocaleString("nl-NL")}`}
                </p>
              )}
            </>
          ) : (
            <>
              <div style={{ fontSize: "var(--text-base)", color: "var(--muted)", fontWeight: 500 }}>{slotLabel}</div>
              <div style={{ fontSize: "var(--text-sm)", color: "var(--primary)", fontWeight: 600, display: "flex", alignItems: "center", justifyContent: "center", gap: "3px", marginTop: "2px" }}>
                <Plus style={{ width: "11px", height: "11px" }} /> {t.dreamTeam.add}
              </div>
            </>
          )}
        </div>
      </Link>
      {member?.canChat && <VendorContactButton vendorId={member.vendorId} name={member.name} photoUrl={member.photo} iconOnly />}
    </div>
  );
}

export default function DreamTeamPage() {
  const { t } = useLang();
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [weddingId, setWeddingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [confirmMember, setConfirmMember] = useState<TeamMember | null>(null);
  const [removing, setRemoving] = useState(false);

  useEffect(() => {
    fetch("/api/weddings/dream-team")
      .then(r => r.json())
      .then(d => { setTeam(d.team ?? []); setWeddingId(d.weddingId ?? null); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  async function handleRemoveConfirmed() {
    if (!confirmMember || !weddingId) return;
    setRemoving(true);
    await fetch(`/api/catalogus/${confirmMember.vendorId}/dream-team`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ weddingId }),
    });
    setTeam(prev => prev.filter(m => m.vendorId !== confirmMember.vendorId));
    setConfirmMember(null);
    setRemoving(false);
  }

  return (
    <div style={{ maxWidth: "860px", margin: "0 auto", padding: "2rem 1.25rem 4rem" }}>
      <div className="mb-8">
        <h1 className="ddp-display" style={{ letterSpacing: "-0.01em", color: "var(--foreground)" }}>{t.dreamTeam.title}</h1>
        <p style={{ fontSize: "var(--text-md)", color: "var(--muted)", marginTop: "4px" }}>
          {t.dreamTeam.subtitle}
        </p>
      </div>

      {loading ? (
        <p style={{ color: "var(--muted)", fontSize: "var(--text-md)" }}>{t.dreamTeam.loading}</p>
      ) : (
        <div
          style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "2rem 1.25rem" }}
          className="dream-team-grid"
        >
          {SLOT_CATEGORIES.map(category => (
            <ShieldCard
              key={category}
              category={category}
              slotLabel={t.dreamTeam.slots[category]}
              member={team.find(m => m.category === category)}
              weddingId={weddingId}
              onRemove={setConfirmMember}
              t={t}
            />
          ))}
        </div>
      )}

      {/* Leveranciers met een categorie buiten de vaste schild-set (bijv.
          ceremoniespreker, of "overig") verdwenen anders volledig uit dit
          overzicht ondanks dat ze wél gekoppeld zijn — hier alsnog tonen
          i.p.v. stil negeren. */}
      {!loading && (() => {
        const slotCategories = new Set<string>(SLOT_CATEGORIES);
        const extra = team.filter(m => !slotCategories.has(m.category));
        if (extra.length === 0) return null;
        return (
          <div style={{ marginTop: "var(--space-10)" }}>
            <p className="ddp-section-label" style={{ marginBottom: "var(--space-3)" }}>{t.dreamTeam.otherLinkedTitle}</p>
            <div>
              {extra.map(m => (
                <Link key={m.vendorId} href={weddingId ? `/weddings/${weddingId}/vendors/${m.wvId}` : `/leveranciers/${m.vendorId}`} className="dash-row" style={{ textDecoration: "none", justifyContent: "space-between" }}>
                  <span style={{ fontWeight: 600, color: "var(--foreground)" }}>{m.name}</span>
                  <span style={{ color: "var(--muted)", fontSize: "var(--text-base)" }}>{getVendorTypeConfig(m.category).label}</span>
                </Link>
              ))}
            </div>
          </div>
        );
      })()}

      {/* Confirmation dialog */}
      {confirmMember && (
        <SpatialOverlay onDismiss={() => { if (!removing) setConfirmMember(null); }}
          style={{
            position: "fixed", inset: 0, zIndex: 50,
            display: "flex", alignItems: "center", justifyContent: "center",
            padding: "1rem",
          }}
          onClick={() => !removing && setConfirmMember(null)}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{
              padding: "2rem",
              maxWidth: "380px",
              width: "100%",
            }}
          >
            <h2 style={{ fontSize: "1.125rem", marginBottom: "var(--space-3)" }}>
              {t.dreamTeam.removeConfirmTitle}
            </h2>
            <p style={{ fontSize: "0.9rem", color: "var(--muted)", marginBottom: "var(--space-8)", lineHeight: 1.5 }}>
              {t.dreamTeam.removeConfirmBody.split("{name}")[0]}<strong>{confirmMember.name}</strong>{t.dreamTeam.removeConfirmBody.split("{name}")[1]}
            </p>
            <div style={{ display: "flex", gap: "var(--space-5)", justifyContent: "flex-end" }}>
              <button
                onClick={() => setConfirmMember(null)}
                disabled={removing}
                className="ddp-btn-secondary"
              >
                {t.dreamTeam.cancel}
              </button>
              <button
                onClick={handleRemoveConfirmed}
                disabled={removing}
                style={{
                  padding: "0.5rem 1.25rem",
                  borderRadius: "8px",
                  background: "var(--danger, #dc2626)",
                  color: "#fff",
                  fontWeight: 600,
                  border: "none",
                  cursor: removing ? "not-allowed" : "pointer",
                  opacity: removing ? 0.6 : 1,
                  fontSize: "var(--text-md)",
                }}
              >
                {removing ? t.dreamTeam.removing : t.dreamTeam.confirmRemove}
              </button>
            </div>
          </div>
        </SpatialOverlay>
      )}
    </div>
  );
}
