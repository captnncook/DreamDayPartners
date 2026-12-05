"use client";

import { useState } from "react";
import UploadZone from "./UploadZone";

const columns = ["Naam", "E-mail", "Telefoon", "Kant", "Dieetwensen", "Allergieën", "Kind", "Groepsnaam", "Type groep"];

async function downloadTemplate(sideNames: string[]) {
  const xlsx = await import("xlsx");
  const book = xlsx.utils.book_new();
  const sheet = xlsx.utils.aoa_to_sheet([columns]);
  sheet["!cols"] = columns.map((_, i) => ({ wch: [28, 30, 20, 20, 26, 26, 10, 28, 16][i] }));
  xlsx.utils.book_append_sheet(book, sheet, "Gasten");
  const guide = xlsx.utils.aoa_to_sheet([
    ["DreamDay · Gastenlijst"], ["Vul één gast per rij in op het tabblad Gasten."],
    ["Naam is verplicht. De overige kolommen mogen leeg blijven."],
    [`Kant: ${sideNames.join(", ")} of Beiden.`], ["Kind: Ja of Nee."],
    ["Voor een familie of groep herhaal je op elke rij dezelfde groepsnaam en geef je als type Familie of Groep op."],
    ["In Numbers of Google Sheets exporteer je de ingevulde lijst als Excel-bestand (.xlsx)."],
  ]);
  guide["!cols"] = [{ wch: 112 }];
  xlsx.utils.book_append_sheet(book, guide, "Uitleg");
  xlsx.writeFile(book, "DreamDay-gastenlijst.xlsx");
}

export default function GuestImport({ weddingId, sideNames, onAdded }: {
  weddingId: string; sideNames: [string, string]; onAdded: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [complete, setComplete] = useState(false);

  async function submit(guests: unknown[]) {
    const response = await fetch(`/api/weddings/${weddingId}/guests/bulk`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ guests }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error);
    setMessage(`${data.imported} gasten toegevoegd.${data.skipped ? ` ${data.skipped} dubbele namen in dezelfde groep overgeslagen.` : ""}`);
    setComplete(true);
    onAdded();
  }

  async function importWorkbook(file: File) {
    setBusy(true);
    setComplete(false);
    setMessage("");
    try {
      if (file.size > 5 * 1024 * 1024) throw new Error("Het Excel-bestand mag maximaal 5 MB zijn.");
      const xlsx = await import("xlsx");
      const book = xlsx.read(await file.arrayBuffer(), { type: "array", sheetRows: 1002 });
      const sheet = book.Sheets.Gasten ?? book.Sheets[book.SheetNames[0]];
      if (!sheet) throw new Error("Het werkblad is leeg.");
      const [headers, ...rows] = xlsx.utils.sheet_to_json<string[]>(sheet, { header: 1, raw: false, defval: "", blankrows: false });
      const indices = (headers ?? []).map(header => header.trim().toLowerCase());
      if (!indices.includes("naam")) throw new Error("De kolom Naam ontbreekt. Gebruik de DreamDay-template.");
      const normalize = (value: string) => value.trim().toLowerCase();
      await submit(rows.map(row => {
        const get = (column: string) => row[indices.indexOf(column)] ?? "";
        const kant = normalize(get("kant"));
        return {
          name: get("naam"), email: get("e-mail"), phone: get("telefoon"), dietary: get("dieetwensen"),
          allergies: get("allergieën"), isChild: ["ja", "yes", "1", "true"].includes(normalize(get("kind"))),
          side: [normalize(sideNames[0]), "bride", "partner 1"].includes(kant) ? "bride"
            : [normalize(sideNames[1]), "groom", "partner 2"].includes(kant) ? "groom" : "both",
          groupName: get("groepsnaam"), groupType: normalize(get("type groep")) === "familie" ? "family" : "group",
        };
      }));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Het werkblad kon niet worden verwerkt.");
    } finally { setBusy(false); }
  }

  return (
    <details className="ddp-card mb-6">
      <summary className="cursor-pointer">Excel-gastenlijst importeren</summary>
      <div className="grid gap-4 pt-4">
        <p className="text-sm text-muted">Open de template in Excel, Numbers of Google Sheets en upload de ingevulde lijst als .xlsx.</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="ddp-btn-secondary" onClick={() => {
            void downloadTemplate(sideNames).catch(() => setMessage("De template kon niet worden gedownload."));
          }}>DreamDay Excel-template downloaden</button>
        </div>
        <UploadZone accept=".xlsx,.xls" multiple={false} processing={busy} complete={complete}
          label="Excel-bestand kiezen" onFiles={([file]) => { void importWorkbook(file); }} />
        {message && <p role="status">{message}</p>}
      </div>
    </details>
  );
}
