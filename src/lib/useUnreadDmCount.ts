"use client";

import { DM_READ_EVENT } from "./dm-read";
import { useEffect, useState } from "react";

// Peilt periodiek het aantal ongelezen DM's. Wordt gebruikt voor het
// berichten-icoon rechtsboven (mobiel) en in de sidebar (desktop).
export function useUnreadDmCount(intervalMs = 20000): number {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let version = 0;

    async function poll() {
      const request = ++version;
      try {
        const res = await fetch("/api/dm/unread");
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled && request === version && typeof data.count === "number") setCount(data.count);
      } catch {
        // stil falen — badge blijft gewoon op de laatst bekende waarde
      }
    }

    poll();
    const interval = setInterval(poll, intervalMs);
    window.addEventListener(DM_READ_EVENT, poll);
    return () => { cancelled = true; clearInterval(interval); window.removeEventListener(DM_READ_EVENT, poll); };
  }, [intervalMs]);

  return count;
}

export function formatUnreadBadge(count: number): string {
  return count >= 3 ? "3+" : String(count);
}
