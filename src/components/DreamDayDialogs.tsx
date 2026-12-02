"use client";

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import SpatialOverlay from "./SpatialOverlay";
import { useLang } from "./LangProvider";

type Request = { message: string; confirm: boolean; resolve: (accepted: boolean) => void };
type OpenDialog = (message: string, confirm?: boolean) => Promise<boolean>;
const DialogContext = createContext<OpenDialog | null>(null);

export function useDreamDayDialog() {
  const open = useContext(DialogContext);
  if (!open) throw new Error("DreamDayDialogs provider ontbreekt");
  return open;
}

export default function DreamDayDialogs({ children }: { children: ReactNode }) {
  const { lang } = useLang();
  const pending = useRef<Request[]>([]);
  const [dialog, setDialog] = useState<Request | null>(null);
  const open = useCallback<OpenDialog>((message, confirm = true) => new Promise(resolve => {
    const request = { message, confirm, resolve };
    pending.current.push(request);
    if (pending.current.length === 1) setDialog(request);
  }), []);

  function close(accepted: boolean) {
    if (!dialog || pending.current[0] !== dialog) return;
    pending.current.shift();
    setDialog(pending.current[0] ?? null);
    dialog.resolve(accepted);
  }

  return (
    <DialogContext.Provider value={open}>
      {children}
      {dialog && (
        <SpatialOverlay
          onDismiss={() => close(false)}
          onClick={event => { if (event.target === event.currentTarget) close(false); }}
          className="fixed inset-0 z-[1100] grid place-items-center p-4"
        >
          <section className="w-full max-w-md space-y-5 p-6">
            <h2>{dialog.confirm ? (lang === "en" ? "Confirm" : "Bevestigen") : "DreamDay"}</h2>
            <p className="whitespace-pre-line text-muted">{dialog.message}</p>
            <div className="flex flex-wrap justify-end gap-2">
              {dialog.confirm && <button className="ddp-btn-secondary" onClick={() => close(false)}>{lang === "en" ? "Cancel" : "Annuleren"}</button>}
              <button className="ddp-btn-primary" onClick={() => close(true)}>
                {dialog.confirm ? (lang === "en" ? "Confirm" : "Bevestigen") : (lang === "en" ? "Close" : "Sluiten")}
              </button>
            </div>
          </section>
        </SpatialOverlay>
      )}
    </DialogContext.Provider>
  );
}
