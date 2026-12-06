"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";

const MAANDEN = [
  "januari", "februari", "maart", "april", "mei", "juni",
  "juli", "augustus", "september", "oktober", "november", "december",
];
const DAGEN = ["ma", "di", "wo", "do", "vr", "za", "zo"];

function toIso(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function fromIso(s: string): Date | null {
  if (!s) return null;
  const [y, m, d] = s.split("-").map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}
function formatDisplay(s: string) {
  const d = fromIso(s);
  if (!d) return "";
  return `${String(d.getDate()).padStart(2, "0")}-${String(d.getMonth() + 1).padStart(2, "0")}-${d.getFullYear()}`;
}
function parseTyped(s: string): string | null {
  const m = s.trim().match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/);
  if (!m) return null;
  const [, dd, mm, yyyy] = m;
  const d = new Date(Number(yyyy), Number(mm) - 1, Number(dd));
  if (d.getFullYear() !== Number(yyyy) || d.getMonth() !== Number(mm) - 1 || d.getDate() !== Number(dd)) return null;
  return toIso(d);
}

export default function DatePicker({
  value,
  onChange,
  min,
  max,
  placeholder = "dd-mm-jjjj",
  label = "Datum",
  className = "ddp-input",
  style,
  inline = false,
}: {
  value: string;
  onChange: (isoDate: string) => void;
  min?: string;
  max?: string;
  placeholder?: string;
  label?: string;
  className?: string;
  style?: React.CSSProperties;
  inline?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const selected = fromIso(value);
  const minDate = fromIso(min ?? "");
  const maxDate = fromIso(max ?? "");
  const [viewDate, setViewDate] = useState(() => selected ?? new Date());
  const wrapRef = useRef<HTMLDivElement>(null);
  const calendarRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const calendarId = useId();
  const [typedValue, setTypedValue] = useState(formatDisplay(value));
  const [typedFocused, setTypedFocused] = useState(false);

  useEffect(() => {
    if (!typedFocused) setTypedValue(formatDisplay(value));
  }, [value, typedFocused]);

  useEffect(() => {
    if (open) setViewDate(selected ?? new Date());
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    }
    if (open) document.addEventListener("pointerdown", onClick, true);
    return () => document.removeEventListener("pointerdown", onClick, true);
  }, [open]);

  useLayoutEffect(() => {
    const wrapper = wrapRef.current;
    const calendar = calendarRef.current;
    const button = buttonRef.current;
    if (inline || !open || !wrapper || !calendar || !button) return;

    function positionCalendar() {
      if (!wrapper || !calendar || !button) return;
      const field = wrapper.getBoundingClientRect();
      const trigger = button.getBoundingClientRect();
      const width = calendar.offsetWidth;
      const margin = 12;
      const left = Math.max(margin, Math.min(trigger.right - width, window.innerWidth - width - margin));
      const above = field.bottom + calendar.offsetHeight + margin > window.innerHeight &&
        field.top > calendar.offsetHeight + margin;
      calendar.style.left = `${left - field.left}px`;
      calendar.style.top = above ? "auto" : "calc(100% + 6px)";
      calendar.style.bottom = above ? "calc(100% + 6px)" : "auto";
      calendar.style.transformOrigin = `${trigger.left + trigger.width / 2 - left}px ${above ? "bottom" : "top"}`;
    }

    positionCalendar();
    window.addEventListener("resize", positionCalendar);
    return () => window.removeEventListener("resize", positionCalendar);
  }, [inline, open, viewDate]);

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const firstOfMonth = new Date(year, month, 1);
  const startOffset = (firstOfMonth.getDay() + 6) % 7; // maandag = 0
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const cells: (Date | null)[] = [];
  for (let i = 0; i < startOffset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(year, month, d));

  function isDisabled(d: Date) {
    if (minDate && d < new Date(minDate.getFullYear(), minDate.getMonth(), minDate.getDate())) return true;
    if (maxDate && d > new Date(maxDate.getFullYear(), maxDate.getMonth(), maxDate.getDate())) return true;
    return false;
  }
  function isSame(a: Date, b: Date | null) {
    return !!b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  }

  function closeCalendar() {
    setOpen(false);
    buttonRef.current?.focus();
  }

  return (
    <div ref={wrapRef} style={{ position: "relative" }} onKeyDown={event => {
      if (event.key === "Escape" && open) {
        event.stopPropagation();
        closeCalendar();
      }
    }}>
      <div className={`ddp-datepicker-shell ${className ?? ""}`.trim()} style={{ display: "flex", alignItems: "center", gap: "var(--space-3)", ...style }}>
        <input
          type="text"
          inputMode="numeric"
          aria-label={label}
          value={typedValue}
          placeholder={placeholder}
          onFocus={() => setTypedFocused(true)}
          onChange={(e) => setTypedValue(e.target.value)}
          onBlur={() => {
            setTypedFocused(false);
            if (!typedValue.trim()) {
              if (value) onChange("");
              return;
            }
            const iso = parseTyped(typedValue);
            if (iso) {
              const d = fromIso(iso)!;
              if (!isDisabled(d)) { onChange(iso); return; }
            }
            // Ongeldige of buiten-bereik invoer: terug naar de laatst geldige waarde
            // i.p.v. de bruidspaar/leverancier stil op een foute datum te laten staan.
            setTypedValue(formatDisplay(value));
          }}
          style={{ border: "none", outline: "none", background: "transparent", flex: 1, minWidth: 0, color: value || typedFocused ? "var(--foreground)" : "var(--muted-light)" }}
        />
        <button
          type="button"
          onClick={() => setOpen(o => !o)}
          ref={buttonRef}
          aria-label="Kalender openen"
          aria-controls={calendarId}
          aria-expanded={open}
          className="ddp-icon-button"
          style={{ background: "none", border: "none", cursor: "pointer", padding: 0, flexShrink: 0 }}
        >
          <Calendar style={{ width: "15px", height: "15px", color: "var(--muted-light)" }} />
        </button>
      </div>

      <div
          ref={calendarRef}
          id={calendarId}
          className="ddp-spatial-menu ddp-anchored-popover"
          data-open={open}
          data-inline={inline}
          inert={!open}
          aria-hidden={!open}
          hidden={inline && !open}
          style={{
            ...(inline ? { position: "relative", marginTop: 6 } : { position: "absolute", top: "calc(100% + 6px)", left: 0, zIndex: 40 }),
            border: "1px solid var(--border)", borderRadius: "var(--radius-lg)",
            padding: "1rem", width: inline ? "min(100%, 290px)" : "min(290px, calc(100vw - 3rem))",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "var(--space-5)" }}>
            <button type="button" onClick={() => setViewDate(new Date(year, month - 1, 1))} aria-label="Vorige maand"
              style={{ background: "none", border: "none", cursor: "pointer", padding: "0.25rem", color: "var(--muted)", display: "flex" }}>
              <ChevronLeft style={{ width: "16px", height: "16px" }} />
            </button>
            <span className="ddp-display" style={{ fontSize: "var(--text-lg)", fontWeight: 700, color: "var(--foreground)", textTransform: "capitalize" }}>
              {MAANDEN[month]} {year}
            </span>
            <button type="button" onClick={() => setViewDate(new Date(year, month + 1, 1))} aria-label="Volgende maand"
              style={{ background: "none", border: "none", cursor: "pointer", padding: "0.25rem", color: "var(--muted)", display: "flex" }}>
              <ChevronRight style={{ width: "16px", height: "16px" }} />
            </button>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: "2px", marginBottom: "var(--space-1)" }}>
            {DAGEN.map(d => (
              <div key={d} style={{ textAlign: "center", fontSize: "var(--text-xs)", fontWeight: 600, color: "var(--muted-light)", padding: "0.25rem 0" }}>
                {d}
              </div>
            ))}
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: "2px" }}>
            {cells.map((d, i) => {
              if (!d) return <div key={i} />;
              const disabled = isDisabled(d);
              const isSelected = isSame(d, selected);
              const isToday = isSame(d, today);
              return (
                <button
                  key={i}
                  type="button"
                  disabled={disabled}
                  aria-label={formatDisplay(toIso(d))}
                  aria-pressed={isSelected}
                  aria-current={isToday ? "date" : undefined}
                  onClick={() => { flushSync(() => { onChange(toIso(d)); closeCalendar(); }); }}
                  style={{
                    aspectRatio: "1", display: "flex", alignItems: "center", justifyContent: "center",
                    borderRadius: "8px", border: "none", fontSize: "var(--text-base)", cursor: disabled ? "default" : "pointer",
                    fontWeight: isSelected ? 700 : 500,
                    background: isSelected ? "var(--gold)" : "transparent",
                    color: disabled ? "var(--muted-light)" : isSelected ? "var(--ink)" : isToday ? "var(--gold-deep)" : "var(--foreground)",
                    opacity: disabled ? 0.4 : 1,
                  }}
                >
                  {d.getDate()}
                </button>
              );
            })}
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", marginTop: "var(--space-5)", paddingTop: "0.75rem", borderTop: "1px solid var(--border)" }}>
            <button type="button" onClick={() => { flushSync(() => { onChange(""); closeCalendar(); }); }}
              style={{ background: "none", border: "none", cursor: "pointer", fontSize: "var(--text-base)", fontWeight: 600, color: "var(--muted)", padding: 0 }}>
              Wissen
            </button>
            <button type="button" onClick={() => { const t = new Date(); t.setHours(0, 0, 0, 0); if (!isDisabled(t)) { flushSync(() => { onChange(toIso(t)); closeCalendar(); }); } }}
              style={{ background: "none", border: "none", cursor: "pointer", fontSize: "var(--text-base)", fontWeight: 600, color: "var(--gold-deep)", padding: 0 }}>
              Vandaag
            </button>
          </div>
      </div>
    </div>
  );
}
