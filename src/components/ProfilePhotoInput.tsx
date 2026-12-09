"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function ProfilePhotoInput({ initial }: { initial?: string | null }) {
  const router = useRouter();
  const [avatar, setAvatar] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  async function upload(file: File) {
    setBusy(true);
    setStatus("");
    try {
      const body = new FormData();
      body.set("photo", file);
      const response = await fetch("/api/account/profielfoto", { method: "POST", body });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setAvatar(data.avatar);
      setStatus("Profielfoto opgeslagen.");
      router.refresh();
    } catch (e) { setStatus(e instanceof Error && e.message ? e.message : "Upload mislukt."); }
    finally { setBusy(false); }
  }
  return <section className="ddp-card mb-6">
    {avatar && <img className="mb-3 size-16 rounded-full object-cover" src={avatar} alt="Jullie profielfoto" />}
    <label className="grid gap-2">Jullie profielfoto
      <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={e => {
        const file = e.target.files?.[0]; e.target.value = ""; if (file) void upload(file);
      }} />
    </label><p className="text-sm text-muted" role="status">{busy ? "Foto uploaden…" : status}</p>
  </section>;
}
