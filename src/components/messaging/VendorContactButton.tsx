"use client";

import { useState } from "react";
import Link from "next/link";
import { Mail, X } from "lucide-react";
import { useLang } from "@/components/LangProvider";
import SpatialOverlay from "@/components/SpatialOverlay";
import DmChat from "./DmChat";

type Chat = {
  conversation: { id: string };
  currentUserId: string;
  recipient: { id: string; name: string; role: string };
};

export default function VendorContactButton({
  vendorId, name, photoUrl, iconOnly = false,
}: {
  vendorId: string;
  name: string;
  photoUrl?: string | null;
  iconOnly?: boolean;
}) {
  const { t } = useLang();
  const [open, setOpen] = useState(false);
  const [chat, setChat] = useState<Chat | null>(null);
  const [status, setStatus] = useState<"loading" | "signin" | "error">();
  const label = `${t.vendors.contact} · ${name}`;

  async function openChat() {
    setOpen(true);
    if (chat || status === "loading") return;

    setStatus("loading");
    try {
      const response = await fetch("/api/dm/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ vendorId }),
      });
      if (response.status === 401) {
        setStatus("signin");
      } else if (response.ok) {
        setChat(await response.json());
        setStatus(undefined);
      } else {
        setStatus("error");
      }
    } catch {
      setStatus("error");
    }
  }

  function close() {
    setOpen(false);
  }

  return (
    <>
      <button type="button" aria-label={label} title={label} aria-haspopup="dialog"
        className={iconOnly ? "ddp-icon-button" : "ddp-btn-secondary"} onClick={openChat}>
        <Mail size={17} strokeWidth={1.5} aria-hidden="true" />
        {!iconOnly && t.vendors.contact}
      </button>
      {open && (
        <SpatialOverlay aria-label={label} className="ddp-vendor-chat-overlay" onDismiss={close}
          onClick={event => { if (event.target === event.currentTarget) close(); }}>
          <div className="ddp-vendor-chat-panel">
            {chat ? (
              <DmChat conversationId={chat.conversation.id} currentUserId={chat.currentUserId}
                otherUser={{ ...chat.recipient, name, photoUrl }} initialMessages={[]} onClose={close} />
            ) : (
              <div className="p-5">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <h2 className="min-w-0 break-words">{name}</h2>
                  <button type="button" className="ddp-icon-button shrink-0" aria-label="Sluiten" onClick={close}>
                    <X size={18} />
                  </button>
                </div>
                {status === "loading" && <p role="status">Gesprek openen…</p>}
                {status === "error" && <p role="alert">Het gesprek kon niet worden geopend.</p>}
                {status === "signin" && <Link className="ddp-btn-primary" href="/login">Log in om een bericht te sturen</Link>}
              </div>
            )}
          </div>
        </SpatialOverlay>
      )}
    </>
  );
}
