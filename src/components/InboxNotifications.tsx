"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { useLang } from "./LangProvider";
import { DM_READ_EVENT } from "@/lib/dm-read";
import { UnreadDmContext } from "@/lib/useUnreadDmCount";

type Incoming = { id: string; conversationId: string; sender: string; createdAt: string };

export default function InboxNotifications({ children }: { children: ReactNode }) {
  const { lang } = useLang();
  const [count, setCount] = useState(0);
  const [notice, setNotice] = useState<Incoming | null>(null);
  const latest = useRef<string | null>(null);

  useEffect(() => {
    let version = 0;
    async function poll() {
      const current = ++version;
      try {
        const res = await fetch("/api/dm/unread");
        if (!res.ok) return;
        const data = await res.json() as { count: number; latest?: Incoming };
        if (current !== version) return;
        setCount(data.count);
        const incoming = data.latest;
        if (!incoming) {
          setNotice(null);
        } else {
          if (latest.current !== null && incoming.createdAt > latest.current) setNotice(incoming);
          else setNotice(previous => previous?.id === incoming.id ? previous : null);
          if (!latest.current || incoming.createdAt > latest.current) latest.current = incoming.createdAt;
        }
        // The initial inbox is a baseline. Only subsequent arrivals raise a toast.
        latest.current ??= "";
      } catch {
        // Keep the last confirmed unread count during a network interruption.
      }
    }
    void poll();
    const timer = window.setInterval(poll, 20000);
    window.addEventListener(DM_READ_EVENT, poll);
    return () => { version++; clearInterval(timer); window.removeEventListener(DM_READ_EVENT, poll); };
  }, []);

  return <UnreadDmContext.Provider value={count}>
    {children}
    {notice && <aside className="ddp-toast" role="status">
      <span>{lang === "en" ? "New message from" : "Nieuw bericht van"} {notice.sender}</span>
      <a className="underline" href={`/dm?gesprek=${encodeURIComponent(notice.conversationId)}`}
        onClick={() => setNotice(null)}>{lang === "en" ? "Open chat" : "Open gesprek"}</a>
      <button className="ddp-icon-button" type="button" onClick={() => setNotice(null)}
        aria-label={lang === "en" ? "Dismiss" : "Melding sluiten"}><X size={16} /></button>
    </aside>}
  </UnreadDmContext.Provider>;
}
