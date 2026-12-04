"use client";
import { useState, useEffect, useRef, useCallback } from "react";
import { ArrowLeft, Send, X } from "lucide-react";
import Link from "next/link";
import ShieldAvatar from "@/components/ShieldAvatar";
import { useLang } from "@/components/LangProvider";

interface DmMessage {
  id: string;
  conversationId: string;
  senderId: string;
  content: string;
  createdAt: string;
  sender: { id: string; name: string; avatar?: string | null };
}

interface Props {
  conversationId: string;
  currentUserId: string;
  otherUser: { id: string; name: string; role: string; label?: string; photoUrl?: string | null };
  initialMessages: DmMessage[];
  onClose?: () => void;
}

function formatTime(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const isToday = d.toDateString() === today.toDateString();
  if (isToday) return d.toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" });
  return new Intl.DateTimeFormat("nl-NL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(d);
}

export default function DmChat({ conversationId, currentUserId, otherUser, initialMessages, onClose }: Props) {
  const { t } = useLang();
  const td = t.dm;
  const ROLE_LABELS = td.roleLabels as Record<string, string>;
  const [messages, setMessages] = useState<DmMessage[]>(initialMessages);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const lastCreatedAt = useRef<string | null>(
    initialMessages.length > 0 ? initialMessages[initialMessages.length - 1].createdAt : null
  );

  const scrollToBottom = useCallback(() => {
    const list = bottomRef.current?.parentElement;
    if (list) list.scrollTop = list.scrollHeight;
  }, []);

  useEffect(() => { scrollToBottom(); }, [messages, scrollToBottom]);

  // Mark conversation as read on mount and when new messages arrive
  useEffect(() => {
    fetch(`/api/dm/conversations/${conversationId}/read`, { method: "POST" }).catch(() => {});
  }, [conversationId, messages.length]);

  // Voegt binnenkomende berichten idempotent toe: een bericht kan zowel via
  // de eigen send()-respons als via een gelijktijdige poll binnenkomen (twee
  // losse network requests zonder gegarandeerde volgorde) — dedupliceren op
  // id voorkomt dat hetzelfde bericht twee keer in de lijst terechtkomt.
  function mergeMessages(prev: DmMessage[], incoming: DmMessage[]) {
    const existingIds = new Set(prev.map(m => m.id));
    const newOnes = incoming.filter(m => !existingIds.has(m.id));
    if (newOnes.length === 0) return prev;
    return [...prev, ...newOnes].sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );
  }

  function bumpLastCreatedAt(iso: string) {
    if (!lastCreatedAt.current || new Date(iso).getTime() > new Date(lastCreatedAt.current).getTime()) {
      lastCreatedAt.current = iso;
    }
  }

  // Poll for new messages every 2.5s
  useEffect(() => {
    const poll = async () => {
      try {
        const url = lastCreatedAt.current
          ? `/api/dm/conversations/${conversationId}/messages?since=${encodeURIComponent(lastCreatedAt.current)}`
          : `/api/dm/conversations/${conversationId}/messages`;
        const res = await fetch(url);
        if (!res.ok) return;
        const data = await res.json();
        if (data.messages?.length > 0) {
          setMessages(prev => mergeMessages(prev, data.messages));
          bumpLastCreatedAt(data.messages[data.messages.length - 1].createdAt);
        }
      } catch {}
    };

    void poll();
    const interval = setInterval(poll, 2500);
    return () => clearInterval(interval);
  }, [conversationId]);

  async function send() {
    const text = input.trim();
    if (!text || sending) return;
    inputRef.current?.focus({ preventScroll: true });
    setSending(true);
    setSendError(false);
    setInput("");

    const optimisticTime = new Date().toISOString();
    const optimisticId = `tmp-${Date.now()}`;
    const optimistic: DmMessage = {
      id: optimisticId,
      conversationId,
      senderId: currentUserId,
      content: text,
      createdAt: optimisticTime,
      sender: { id: currentUserId, name: td.you },
    };
    setMessages(prev => [...prev, optimistic]);

    try {
      const res = await fetch(`/api/dm/conversations/${conversationId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: text }),
      });
      if (res.ok) {
        const { message } = await res.json();
        setMessages(prev => {
          // Als een gelijktijdige poll dit bericht al binnenhaalde, is de tmp-
          // placeholder de enige die nog verwijderd moet worden i.p.v. het
          // bericht nog een keer toe te voegen.
          const withoutOptimistic = prev.filter(m => m.id !== optimisticId);
          return mergeMessages(withoutOptimistic, [message]);
        });
        bumpLastCreatedAt(message.createdAt);
      } else {
        throw new Error();
      }
    } catch {
      setMessages(prev => prev.filter(m => m.id !== optimisticId));
      setInput(current => current || text);
      setSendError(true);
    } finally {
      setSending(false);
    }
  }

  function onKey(e: React.KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); }
  }

  return (
    <div className={`mx-auto flex w-full max-w-[600px] min-h-0 flex-col ${onClose ? "h-full" : "ddp-chat-detail"}`}>
      {/* Header */}
      <div style={{
        display: "flex", alignItems: "center", gap: "0.875rem",
        padding: "1rem 1.25rem", borderBottom: "1px solid var(--border)",
        background: "var(--card)", position: "sticky", top: 0, zIndex: 10,
      }}>
        {!onClose && (
          <Link href="/dm" aria-label={td.backToConversations} className="ddp-icon-button text-muted">
            <ArrowLeft className="w-5 h-5" />
          </Link>
        )}
        {otherUser.role === "vendor" ? (
          <ShieldAvatar photoUrl={otherUser.photoUrl} clipId={otherUser.id} size={30} />
        ) : (
          <div style={{
            width: "2.25rem", height: "2.25rem", borderRadius: "50%",
            background: "var(--accent)", display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: "var(--text-lg)", fontWeight: 700, color: "var(--primary)",
          }}>
            {otherUser.name.charAt(0)}
          </div>
        )}
        <div>
          <h1 data-spatial-detail className="text-lg" style={{ fontSize: "var(--type-card)" }}>{otherUser.name}</h1>
          <div style={{ fontSize: "var(--text-sm)", color: "var(--muted)" }}>{otherUser.label ?? ROLE_LABELS[otherUser.role] ?? otherUser.role}</div>
        </div>
        {onClose && (
          <button type="button" onClick={onClose} className="ddp-icon-button ml-auto" aria-label={t.draaiboek.close}>
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Messages */}
      <div style={{ flex: 1, overflowY: "auto", padding: "1rem 1.25rem", display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
        {messages.length === 0 && (
          <div style={{ textAlign: "center", color: "var(--muted)", fontSize: "var(--text-md)", marginTop: "var(--space-10)" }}>
            {td.startConversationPrompt}
          </div>
        )}
        {messages.map((msg, i) => {
          const isMine = msg.senderId === currentUserId;
          const prevMsg = messages[i - 1];
          const showTime = !prevMsg || new Date(msg.createdAt).getTime() - new Date(prevMsg.createdAt).getTime() > 5 * 60 * 1000;

          return (
            <div key={msg.id}>
              {showTime && (
                <div style={{ textAlign: "center", fontSize: "var(--text-xs)", color: "var(--muted)", margin: "0.5rem 0" }}>
                  {formatTime(msg.createdAt)}
                </div>
              )}
              <div style={{ display: "flex", justifyContent: isMine ? "flex-end" : "flex-start" }}>
                <div style={{
                  maxWidth: "72%", padding: "0.625rem 0.875rem",
                  borderRadius: isMine ? "1.25rem 1.25rem 0.25rem 1.25rem" : "1.25rem 1.25rem 1.25rem 0.25rem",
                  background: isMine ? "var(--primary)" : "var(--accent)",
                  color: isMine ? "white" : "var(--foreground)",
                  fontSize: "var(--text-lg)", lineHeight: 1.4,
                  wordBreak: "break-word",
                }}>
                  {msg.content}
                </div>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {sendError && <p role="alert" className="px-5 py-2 text-sm text-danger">Het bericht kon niet worden verstuurd.</p>}

      {/* Input */}
      <div style={{
        padding: "0.75rem 1rem", borderTop: "1px solid var(--border)",
        background: "var(--card)", display: "flex", gap: "var(--space-4)", alignItems: "flex-end",
      }}>
        <textarea
          ref={inputRef}
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={onKey}
          placeholder={td.messagePlaceholderDots}
          aria-label={td.messagePlaceholderDots}
          rows={1}
          className="ddp-input min-w-0 flex-1 resize-none"
          style={{ lineHeight: 1.4, maxHeight: "120px", overflowY: "auto" }}
          onInput={e => {
            const el = e.currentTarget;
            el.style.height = "auto";
            el.style.height = `${el.scrollHeight}px`;
          }}
        />
        <button
          onClick={send}
          disabled={!input.trim() || sending}
          aria-label={td.sendMessageAria}
          className="ddp-icon-button shrink-0"
          style={{
            background: input.trim() ? "var(--primary)" : "var(--border)",
            border: "none", cursor: input.trim() ? "pointer" : "default",
            transition: "background var(--transition-fast)",
          }}
        >
          <Send className="w-4 h-4" style={{ color: "white" }} />
        </button>
      </div>
    </div>
  );
}
