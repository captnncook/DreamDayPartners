"use client";

import { useEffect } from "react";

export const DM_READ_EVENT = "dreamday:dm-read";

async function markDmRead(conversationId: string, messageId: string) {
  try {
    const response = await fetch(`/api/dm/conversations/${conversationId}/read`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messageId }),
    });
    if (response.ok) window.dispatchEvent(new Event(DM_READ_EVENT));
  } catch {
    // The next inbox poll can retry after a transient network failure.
  }
}


export function useMarkDmRead(conversationId: string, messageId?: string) {
  useEffect(() => {
    if (!messageId) return;
    const markVisible = () => {
      if (document.visibilityState === "visible") void markDmRead(conversationId, messageId);
    };
    markVisible();
    document.addEventListener("visibilitychange", markVisible);
    return () => document.removeEventListener("visibilitychange", markVisible);
  }, [conversationId, messageId]);
}
