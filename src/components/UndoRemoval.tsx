"use client";

import { useLayoutEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { useLang } from "./LangProvider";
import { useDreamDayDialog } from "./DreamDayDialogs";

type Removal = {
  scope: string;
  key: string;
  label: string;
  timer: number;
  committing: boolean;
};
const empty: Removal[] = [];
let entries = empty;
let sessionGeneration = 0;
const listeners = new Set<() => void>();
const handlers = new Map<string, (item: unknown) => void | Promise<void>>();
const commits = new Map<string, Promise<void>>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
function publish(next: Removal[]) {
  entries = next;
  listeners.forEach(listener => listener());
}
function cancel(entry: Removal) {
  if (entry.committing) return;
  clearTimeout(entry.timer);
  publish(entries.filter(row => row !== entry));
}
function useEntries() {
  return useSyncExternalStore(subscribe, () => entries, () => empty);
}

export function UndoNotices() {
  const active = useEntries();
  const { lang } = useLang();
  // This component belongs to the authenticated layout, keyed by account.
  useLayoutEffect(() => () => {
    sessionGeneration++;
    entries.forEach(cancel);
  }, []);
  return <aside className="ddp-undo-notices" aria-live="polite" aria-relevant="additions">
    {active.filter(entry => !entry.committing).map(entry => <div key={entry.scope + "/" + entry.key} className="ddp-undo-notice">
      <span>{entry.label} · {lang === "en" ? "Removed" : "Verwijderd"}</span>
      <button type="button" className="ddp-btn-secondary" onClick={() => cancel(entry)}>
        {lang === "en" ? "Undo" : "Ongedaan maken"}
      </button>
    </div>)}
  </aside>;
}

// Hide immediately; only send the original, authorized mutation after the undo window.
// Navigation keeps the notice alive. A remounted list takes over its pending actions.
export function useUndoRemoval<T>(list: string, commit: (value: T) => void | Promise<void>) {
  const latest = useRef(commit);
  const scope = usePathname() + "/" + list;
  const active = useEntries();
  const hidden = useMemo(() => new Set(active.filter(row => row.scope === scope).map(row => row.key)), [active, scope]);
  const dialog = useDreamDayDialog();
  const { lang } = useLang();
  useLayoutEffect(() => {
    latest.current = commit;
    handlers.set(scope, item => commit(item as T));
    return () => { handlers.delete(scope); };
  }, [scope, commit]);

  function remove(key: string, label: string, value: T) {
    if (entries.some(row => row.scope === scope && row.key === key)) return;
    const entry: Removal = { scope, key, label, committing: false, timer: 0 };
    const generation = sessionGeneration;
    entry.timer = window.setTimeout(() => {
      entry.committing = true;
      publish([...entries]);
      // Serialize list updates, including intake modules which save an entire list.
      const job = (commits.get(scope) ?? Promise.resolve()).then(async () => {
        try {
          if (generation !== sessionGeneration) return;
          const apply = handlers.get(scope) ?? latest.current;
          await apply(value);
        } catch {
          void dialog(lang === "en" ? "Could not remove the item." : "Het item kon niet worden verwijderd.", false);
        } finally {
          publish(entries.filter(row => row !== entry));
        }
      });
      commits.set(scope, job);
      void job.finally(() => { if (commits.get(scope) === job) commits.delete(scope); });
    }, 10000);
    publish([...entries, entry]);
  }
  return { remove, hidden };
}
