"use client";

import { useEffect } from "react";

export default function StatusToast({ msg, onDone }: { msg: string; onDone: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDone, 3000);
    return () => clearTimeout(t);
  }, [onDone]);
  return (
    <div role="status" className="ddp-toast">
      {msg}
    </div>
  );
}
