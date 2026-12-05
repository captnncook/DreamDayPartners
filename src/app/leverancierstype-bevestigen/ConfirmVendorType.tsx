"use client";

import { useState } from "react";

export default function ConfirmVendorType() {
  const [busy, setBusy] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState("");

  async function confirm() {
    setBusy(true);
    setError("");
    try {
      const token = window.location.hash.slice(1);
      const response = await fetch("/api/vendor/type-confirm", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token }),
      });
      if (!response.ok) throw new Error((await response.json()).error ?? "De wijziging kon niet worden bevestigd.");
      setConfirmed(true);
      window.history.replaceState(null, "", window.location.pathname);
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "De wijziging kon niet worden bevestigd.");
    } finally { setBusy(false); }
  }

  return confirmed ? <p role="status">Je leverancierstype is gewijzigd.</p> : (
    <div>
      {error && <p className="mb-3 text-danger" role="alert">{error}</p>}
      <button className="ddp-btn-primary" type="button" disabled={busy} onClick={confirm}>{busy ? "Bevestigen…" : "Wijziging bevestigen"}</button>
    </div>
  );
}
