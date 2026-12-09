"use client";

import { useEffect, useRef, useState } from "react";
import RollingValue from "./RollingValue";
import { EXAMPLE_WEDDINGS_PER_MONTH, HOURS_SAVED_PER_WEDDING } from "@/lib/pricing";

export default function SavingsExample({ english }: { english: boolean }) {
  const [count, setCount] = useState(EXAMPLE_WEDDINGS_PER_MONTH);
  const hours = count * HOURS_SAVED_PER_WEDDING;
  const panel = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setVisible(true);
        observer.disconnect();
      }
    });
    if (panel.current) observer.observe(panel.current);
    return () => observer.disconnect();
  }, []);
  return <section ref={panel} className="ddp-card mb-5">
    <h3>{english ? "What could you save in a month?" : "Hoeveel tijd kun je per maand terugwinnen?"}</h3>
    <p className="my-3 text-4xl text-primary"><RollingValue text={String(visible ? hours : 0)} /> {english ? "hours" : "uur"}</p>
    <dl className="mb-5 grid gap-2">
      {[1, 3, 6].map(months => <div key={months} className="grid grid-cols-[5rem_1fr_4rem] items-center gap-2 text-sm">
        <dt>{months} {english ? (months === 1 ? "month" : "months") : (months === 1 ? "maand" : "maanden")}</dt>
        <dd className="col-span-2 grid grid-cols-[1fr_4rem] items-center gap-2 text-right">
          <span aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-sand">
            <span className="block h-full rounded-full bg-primary motion-safe:transition-[width]" style={{ width: `${visible ? count * months / 60 * 100 : 0}%` }} />
          </span>
          <span>{hours * months} {english ? "h" : "uur"}</span>
        </dd>
      </div>)}
    </dl>
    <label className="grid gap-2">{count} {english ? "weddings per month" : "bruiloften per maand"}
      <input type="range" min="1" max="10" value={count} className="ddp-range" onChange={e => setCount(Number(e.target.value))} />
    </label>
    <p className="mt-2 text-sm text-muted">{english ? "Example based on" : "Rekenvoorbeeld op basis van"} {HOURS_SAVED_PER_WEDDING} {english ? "hours per wedding for coordination and preparation." : "uur per bruiloft voor afstemming en voorbereiding."}</p>
  </section>;
}
