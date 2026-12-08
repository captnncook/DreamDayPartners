"use client";

import { useState } from "react";

// Draft forms apply their edits immediately, so submitting the form also works during undo.
export function useDraftUndo<T>(restore: (item: T, position: number) => void, english = false) {
  const [removed, setRemoved] = useState<{ item: T; position: number; label: string; key: string }[]>([]);
  function remember(item: T, position: number, label: string) {
    const entry = { item, position, label, key: crypto.randomUUID() };
    setRemoved(current => [...current, entry]);
  }
  const controls = removed.map(entry => (
    <button key={entry.key} type="button" className="ddp-btn-secondary" onClick={() => {
      restore(entry.item, entry.position);
      setRemoved(current => current.filter(row => row !== entry));
    }}>{english ? "Undo" : "Ongedaan maken"} · {entry.label}</button>
  ));
  return { remember, controls, clear: () => setRemoved([]) };
}
