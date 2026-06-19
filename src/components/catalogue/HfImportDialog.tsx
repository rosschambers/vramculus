"use client";

import { useState } from "react";
import { useCatalogue } from "@/hooks/useCatalogue";
import { useServerFeatures } from "@/hooks/useServerFeatures";
import { importRepo, normalizeRepo } from "@/lib/client/hf";

export function HfImportDialog() {
  const addEntry = useCatalogue((s) => s.addEntry);
  const { hfImport } = useServerFeatures();
  const [value, setValue] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    const repo = normalizeRepo(value);
    if (!repo) {
      setStatus("Enter a Hugging Face repo as owner/name or a full URL.");
      return;
    }
    setBusy(true);
    setStatus("Importing…");
    const result = await importRepo(repo);
    setBusy(false);
    if (result.ok) {
      addEntry(result.entry);
      setStatus(`Imported ${result.entry.displayName}.`);
      setValue("");
    } else {
      setStatus(result.error);
    }
  }

  return (
    <div className="mb-4">
      <div className="flex gap-1.5">
        <input
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="owner/model-GGUF"
          aria-label="Hugging Face repo"
          disabled={!hfImport}
          className="flex-1 rounded-md border border-border bg-panel-2 px-2 py-1.5 font-mono text-[12px] disabled:opacity-50"
        />
        <button
          type="button"
          onClick={submit}
          disabled={!hfImport || busy}
          title={hfImport ? "Import model metadata from Hugging Face" : "Available when the backend is running"}
          className="rounded-md border border-border bg-panel-2 px-2.5 py-1.5 text-[12px] hover:border-accent hover:text-accent disabled:opacity-50 disabled:hover:border-border disabled:hover:text-text"
        >
          Import from HF
        </button>
      </div>
      {status ? <p className="mt-1.5 text-[11.5px] text-dim">{status}</p> : null}
    </div>
  );
}
