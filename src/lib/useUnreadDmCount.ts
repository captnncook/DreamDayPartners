"use client";

import { createContext, useContext } from "react";

export const UnreadDmContext = createContext(0);

// Peilt periodiek het aantal ongelezen DM's. Wordt gebruikt voor het
// berichten-icoon rechtsboven (mobiel) en in de sidebar (desktop).
// InboxNotifications deelt één peiling met beide navigaties.
export function useUnreadDmCount() {
  return useContext(UnreadDmContext);
}

export function formatUnreadBadge(count: number): string {
  return count >= 3 ? "3+" : String(count);
}
