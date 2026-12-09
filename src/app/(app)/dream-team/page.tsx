"use client";

import { LoadingSkeleton } from "@/components/Skeleton";
import { useUndoRemoval } from "@/components/UndoRemoval";

import VendorContactButton from "@/components/messaging/VendorContactButton";
import SpatialOverlay from "@/components/SpatialOverlay";
import { useState, useEffect } from "react";
import Link from "next/link";
import { Plus, X } from "lucide-react";
import { getVendorTypeConfig } from "@/lib/vendorTypeConfigs";
import { useLang } from "@/components/LangProvider";
import WeddingVendorSlots from "@/components/WeddingVendorSlots";
import type { T } from "@/lib/i18n";

const SLOT_CATEGORIES = [
  "weddingplanner", "fotograaf", "videograaf", "trouwlocatie", "catering", "bloemist",
  "dj", "liveband", "haarstylist", "bakker", "vervoer", "decoratie",
  "fotocabine", "bruidsmode", "herenmode", "juwelier",
] as const;

type TeamMember = { vendorId: string; wvId: string; name: string; category: string; photo: string | null; canChat: boolean };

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
  const [hiddenCategories, setHiddenCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirmMember, setConfirmMember] = useState<TeamMember | null>(null);

  useEffect(() => {
    fetch("/api/weddings/dream-team")
      .then(r => r.json())
      .then(d => { setTeam(d.team ?? []); setHiddenCategories(d.hiddenVendorCategories ?? []); setWeddingId(d.weddingId ?? null); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  const removal = useUndoRemoval("dream-team", async (member: TeamMember) => {
    const response = await fetch(`/api/catalogus/${member.vendorId}/dream-team`, {
      method: "DELETE", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ weddingId }),
    });
    if (!response.ok) throw new Error();
    setTeam(prev => prev.filter(row => row.vendorId !== member.vendorId));
  });
  function handleRemoveConfirmed() {
    if (!confirmMember || !weddingId) return;
    removal.remove(confirmMember.vendorId, confirmMember.name, confirmMember);
    setConfirmMember(null);
  }

  return (
    <div className="ddp-workspace" style={{ maxWidth: "860px", margin: "0 auto", padding: "2rem 1.25rem 4rem" }}>
      <div className="mb-8">
        <h1 className="ddp-display" style={{ letterSpacing: "-0.01em", color: "var(--foreground)" }}>{t.dreamTeam.title}</h1>
        <p style={{ fontSize: "var(--text-md)", color: "var(--muted)", marginTop: "4px" }}>
          {t.dreamTeam.subtitle}
        </p>
      </div>

      {loading ? (
        <LoadingSkeleton layout="cards" label={t.dreamTeam.loading} />
      ) : (
        <div
          style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "2rem 1.25rem" }}
          className="dream-team-grid"
        >
          {SLOT_CATEGORIES.filter(category => team.some(member => member.category === category && !removal.hidden.has(member.vendorId))).map(category => (
            <ShieldCard
              key={category}
              category={category}
              slotLabel={t.dreamTeam.slots[category]}
              member={team.find(m => !removal.hidden.has(m.vendorId) && m.category === category)}
              weddingId={weddingId}
              onRemove={setConfirmMember}
              t={t}
            />
          ))}
        </div>
      )}

      {!loading && weddingId && <section className="my-8"><h2 className="dash-section-title">Vul jullie Dream Team aan</h2>
        <WeddingVendorSlots weddingId={weddingId} linked={team.map(member => member.category)} initialHidden={hiddenCategories} />
      </section>}

      {/* Leveranciers met een categorie buiten de vaste schild-set (bijv.
          ceremoniespreker, of "overig") verdwenen anders volledig uit dit
          overzicht ondanks dat ze wél gekoppeld zijn — hier alsnog tonen
          i.p.v. stil negeren. */}
      {!loading && (() => {
        const slotCategories = new Set<string>(SLOT_CATEGORIES);
        const extra = team.filter(m => !removal.hidden.has(m.vendorId) && !slotCategories.has(m.category));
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
        <SpatialOverlay onDismiss={() => { setConfirmMember(null); }}
          style={{
            position: "fixed", inset: 0, zIndex: 50,
            display: "flex", alignItems: "center", justifyContent: "center",
            padding: "1rem",
          }}
          onClick={() => setConfirmMember(null)}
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
                className="ddp-btn-secondary"
              >
                {t.dreamTeam.cancel}
              </button>
              <button
                onClick={handleRemoveConfirmed}
                style={{
                  padding: "0.5rem 1.25rem",
                  borderRadius: "8px",
                  background: "var(--danger, #dc2626)",
                  color: "#fff",
                  fontWeight: 600,
                  border: "none",
                  cursor: "pointer",
                  fontSize: "var(--text-md)",
                }}
              >
                {t.dreamTeam.confirmRemove}
              </button>
            </div>
          </div>
        </SpatialOverlay>
      )}
    </div>
  );
}
