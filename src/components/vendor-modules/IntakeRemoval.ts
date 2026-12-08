"use client";

import { createContext, useContext } from "react";

type Remove = (field: string, id: string, parentId?: string) => Promise<void>;
export const IntakeRemovalContext = createContext<Remove | null>(null);

export function useRemoveIntakeItem() {
  const remove = useContext(IntakeRemovalContext);
  if (!remove) throw new Error("IntakeRemovalContext ontbreekt");
  return remove;
}
