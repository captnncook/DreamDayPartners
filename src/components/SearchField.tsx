"use client";

import { Search, X } from "lucide-react";
import { useRef, type RefObject } from "react";
import { useLang } from "./LangProvider";

export default function SearchField({ value, onChange, placeholder, className = "", inputRef }: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  className?: string;
  inputRef?: RefObject<HTMLInputElement | null>;
}) {
  const localRef = useRef<HTMLInputElement>(null);
  const ref = inputRef ?? localRef;
  const { lang } = useLang();
  return (
    <div className={`ddp-search ddp-search-field ${className}`}>
      <Search aria-hidden="true" />
      <input ref={ref} type="search" aria-label={placeholder} placeholder={placeholder}
        value={value} onChange={event => onChange(event.currentTarget.value)} />
      {value && <button type="button" aria-label={lang === "en" ? "Clear search" : "Zoekopdracht wissen"}
        onClick={() => { onChange(""); ref.current?.focus(); }}><X size={16} aria-hidden="true" /></button>}
    </div>
  );
}
