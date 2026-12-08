"use client";

import { useEffect } from "react";

const targets = '[data-magnetic], a[href^="/aanmelden"].ddp-btn-primary, a[href^="/aanmelden"].ddp-btn-secondary, a[href^="/aanmelden"].ddp-btn-gold';

export default function MagneticActions() {
  useEffect(() => {
    const media = matchMedia("(min-width: 1024px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
    let active: HTMLElement | undefined;
    let frame = 0;
    let x = 0, y = 0;
    function reset() {
      cancelAnimationFrame(frame);
      frame = 0;
      active?.style.removeProperty("--lean-x");
      active?.style.removeProperty("--lean-y");
      active = undefined;
    }
    function update() {
      frame = 0;
      let nearest: HTMLElement | undefined;
      let distance = 48;
      let dx = 0, dy = 0;
      for (const el of document.querySelectorAll<HTMLElement>(targets)) {
        if (el.matches(':disabled, [aria-disabled="true"]') || el.closest('[inert]') || !el.getClientRects().length) continue;
        const rect = el.getBoundingClientRect();
        // Measure the resting hit area even while the button is leaning.
        const lean = getComputedStyle(el).translate.split(" ").map(parseFloat);
        const cx = rect.left + rect.width / 2 - (lean[0] || 0);
        const cy = rect.top + rect.height / 2 - (lean[1] || 0);
        const gap = Math.hypot(Math.max(0, Math.abs(x-cx)-rect.width/2), Math.max(0, Math.abs(y-cy)-rect.height/2));
        if (gap >= distance) continue;
        const hit = document.elementFromPoint(cx, cy);
        if (!hit || !el.contains(hit)) continue;
        nearest = el; distance = gap; dx = x-cx; dy = y-cy;
      }
      if (active !== nearest) reset();
      active = nearest;
      if (!active) return;
      const factor = Math.min(0.18, 10 / (Math.hypot(dx, dy) || 1)) * (1-distance/48);
      active.style.setProperty("--lean-x", dx*factor + "px");
      active.style.setProperty("--lean-y", dy*factor + "px");
    }
    function move(event: PointerEvent) {
      if (event.pointerType !== "mouse" || !media.matches) return reset();
      x = event.clientX; y = event.clientY;
      if (!frame) frame = requestAnimationFrame(update);
    }
    document.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerleave", reset);
    window.addEventListener("scroll", reset, true);
    window.addEventListener("blur", reset);
    media.addEventListener("change", reset);
    return () => {
      reset();
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerleave", reset);
      window.removeEventListener("scroll", reset, true);
      window.removeEventListener("blur", reset);
      media.removeEventListener("change", reset);
    };
  }, []);
  return null;
}
