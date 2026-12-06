"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";

export default function SegmentedControl({ value, children, className = "" }: {
  value: string;
  children: ReactNode;
  className?: string;
}) {
  const group = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const root = group.current;
    const active = root?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]');
    if (!root || !active) return;

    function position() {
      if (!root || !active) return;
      root.style.setProperty("--pill-x", active.offsetLeft + "px");
      root.style.setProperty("--pill-y", active.offsetTop + "px");
      root.style.setProperty("--pill-width", active.offsetWidth + "px");
      root.style.setProperty("--pill-height", active.offsetHeight + "px");
      root.dataset.measured = "true";
    }

    position();
    const observer = new ResizeObserver(position);
    observer.observe(root);
    for (const button of root.querySelectorAll("button")) observer.observe(button);
    return () => observer.disconnect();
  }, [value]);

  return <div ref={group} className={`ddp-segments ${className}`}>
    <span aria-hidden="true" className="ddp-selection-pill" />
    {children}
  </div>;
}
