"use client";

import { Check, Upload } from "lucide-react";
import { useId, useRef, useState } from "react";

type UploadState = { total: number; completed: number; percent: number; busy: boolean; errors: string[]; retryFiles?: File[] };

export function uploadForm<T>(endpoint: string, form: FormData, onProgress: (progress: number) => void): Promise<T> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", endpoint);
    xhr.responseType = "json";
    xhr.timeout = 120000;
    xhr.upload.onprogress = event => {
      if (event.lengthComputable) onProgress(Math.min(99, Math.floor(event.loaded / event.total * 100)));
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300 && xhr.response) resolve(xhr.response);
      else reject(new Error(xhr.response?.error || "Upload mislukt."));
    };
    xhr.onerror = xhr.ontimeout = xhr.onabort = () => reject(new Error("De verbinding is onderbroken."));
    xhr.send(form);
  });
}

export function useFileUpload() {
  const [state, setState] = useState<UploadState>();
  const running = useRef(false);

  async function run<T>(files: File[], send: (file: File, progress: (value: number) => void) => Promise<T>,
    store: (values: T[]) => void | Promise<void>) {
    if (!files.length || running.current) return false;
    running.current = true;
    const total = files.length;
    const results: T[] = [];
    const retryFiles: File[] = [];
    const errors: string[] = [];
    setState({ total, completed: 0, percent: 0, busy: true, errors: [] });
    try {
      for (const file of files) {
        try {
          results.push(await send(file, percent => setState(current => current && { ...current, percent })));
          setState(current => current && { ...current, completed: results.length });
        } catch (error) {
          retryFiles.push(file);
          errors.push(`${file.name} · ${error instanceof Error ? error.message : "Upload mislukt."}`);
        }
      }
      if (results.length) await store(results);
    } catch (error) {
      results.length = 0;
      errors.push(error instanceof Error ? error.message : "De bestanden konden niet worden opgeslagen.");
    } finally {
      running.current = false;
      setState({ total, completed: results.length, percent: results.length ? 100 : 0, busy: false, errors, retryFiles });
    }
    return errors.length === 0;
  }
  return { state, run, reset: () => setState(undefined) };
}

function UploadLabel({ state }: { state: UploadState }) {
  const { busy, errors, total, completed, percent } = state;
  if (busy) return <>
    <span>{total === 1 ? `${percent}%` : `${completed}/${total}`}</span>
    <progress aria-label="Uploadvoortgang" max={100} value={total === 1 ? percent : completed / total * 100} />
  </>;
  if (errors.length) return <span>{completed}/{total} geüpload</span>;
  return <><Check size={18} aria-hidden="true" /><span>{total === 1 ? "Geüpload" : `${total}/${total} geüpload`}</span></>;
}

export default function UploadZone({ onFiles, accept, label, disabled, multiple = true, maxMB = 50, selection = [], state, processing, complete }: {
  onFiles: (files: File[]) => void;
  accept: string;
  label: string;
  disabled?: boolean;
  multiple?: boolean;
  maxMB?: number;
  selection?: File[];
  state?: UploadState;
  processing?: boolean;
  complete?: boolean;
}) {
  const id = useId();
  const depth = useRef(0);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const busy = disabled || state?.busy || processing;
  const feedback = state || processing || complete;
  const matches = (file: File) => accept.split(",").some(pattern => {
    const type = pattern.trim().toLowerCase();
    return type.startsWith(".") ? file.name.toLowerCase().endsWith(type) :
      type.endsWith("/*") ? file.type.toLowerCase().startsWith(type.slice(0, -1)) : type === file.type.toLowerCase();
  });
  function select(files: File[]) {
    if (busy || !files.length) return;
    if ((!multiple && files.length > 1) || files.length > 30 || files.some(file => !matches(file) || !file.size || file.size > maxMB * 1024 * 1024)) {
      setError(multiple ? `Kies maximaal 30 ondersteunde bestanden van maximaal ${maxMB} MB per bestand.` : `Kies één ondersteund bestand van maximaal ${maxMB} MB.`);
      return;
    }
    setError("");
    onFiles(files);
  }

  return (
    <div className="grid gap-2 min-w-0">
      <div className="ddp-upload-zone" data-dragging={dragging}
        onDragEnter={event => {
          if (!event.dataTransfer.types.includes("Files")) return;
          event.preventDefault();
          depth.current++;
          if (!busy) setDragging(true);
        }}
        onDragOver={event => {
          if (!event.dataTransfer.types.includes("Files")) return;
          event.preventDefault();
          event.dataTransfer.dropEffect = busy ? "none" : "copy";
        }}
        onDragLeave={() => { depth.current = Math.max(0, depth.current - 1); if (!depth.current) setDragging(false); }}
        onDrop={event => {
          event.preventDefault();
          depth.current = 0;
          setDragging(false);
          select(Array.from(event.dataTransfer.files));
        }}>
        <Upload size={19} aria-hidden="true" />
        <p>{dragging ? "Laat los om bestanden te selecteren" : "Sleep bestanden naar dit venster"}</p>
        <input id={id} aria-label={label} type="file" className="sr-only peer" accept={accept} multiple={multiple} disabled={busy}
          onChange={event => { select(Array.from(event.target.files ?? [])); event.target.value = ""; }} />
        <label htmlFor={id} title={label}
          className={`ddp-upload-trigger ddp-btn-secondary peer-focus-visible:outline ${feedback ? "ddp-upload-status" : ""}`}
          data-status={feedback ? state?.busy || processing ? "busy" : state?.errors.length ? "error" : "done" : undefined}
          aria-disabled={busy} aria-live="polite">
          {state ? <UploadLabel state={state} /> : processing ? <><span className="ddp-upload-spinner" aria-hidden="true" /><span>Gastenlijst verwerken…</span></> : complete
            ? <><Check size={18} aria-hidden="true" /><span>Geïmporteerd</span></> : label}
        </label>
        {selection.length > 0 && <p className="text-sm break-all">{selection.length === 1 ? selection[0].name : `${selection.length} bestanden geselecteerd`}</p>}
      </div>
      {Boolean(state?.retryFiles?.length) && <button type="button" className="ddp-btn-secondary justify-self-start"
        disabled={busy} onClick={() => select(state?.retryFiles ?? [])}>Mislukte bestanden opnieuw proberen</button>}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      {state?.errors.map((issue, index) => <p role="alert" key={index} className="text-sm text-danger">{issue}</p>)}
    </div>
  );
}
