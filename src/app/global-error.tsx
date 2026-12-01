"use client";

import { useEffect } from "react";
import { reportClientError } from "@/lib/reportClientError";

// Laatste redmiddel: vangt fouten die zelfs de root-layout laten crashen.
// Moet zijn eigen <html>/<body> renderen, want dit vervangt de hele boom.
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    reportClientError(error, undefined, { digest: error.digest, boundary: "global" });
  }, [error]);

  return (
    <html lang="nl">
      <body style={{ margin: 0, background: "#FAF9F6", color: "#142B23", fontFamily: "system-ui, sans-serif" }}>
        <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: "1.5rem" }}>
          <div style={{ textAlign: "center", maxWidth: "420px" }}>
            <h2 style={{ fontSize: "1.5rem", fontWeight: 400, marginBottom: "0.75rem" }}>Er ging iets mis</h2>
            <p style={{ fontSize: "0.875rem", color: "#5C665F", marginBottom: "1rem" }}>{error.message || "Onbekende fout"}</p>
            <button
              onClick={reset}
              style={{ background: "#1C352B", color: "white", border: "none", borderRadius: "16px", padding: "0.6rem 1.5rem", fontSize: "0.875rem", cursor: "pointer" }}
            >
              Opnieuw proberen
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
