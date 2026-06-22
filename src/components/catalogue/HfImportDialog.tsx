"use client";

import { useState } from "react";
import { useCatalogue } from "@/hooks/useCatalogue";
import { useServerFeatures } from "@/hooks/useServerFeatures";
import { importRepo, normalizeRepo } from "@/lib/client/hf";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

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
    <div>
      <div className="flex items-center gap-1.5">
        <input
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="owner/model-GGUF"
          aria-label="Hugging Face repo"
          disabled={!hfImport}
          className="w-44 rounded-md border border-input bg-panel-2 px-2 py-1.5 font-mono text-[12px] focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50"
        />
        <Tooltip>
          <TooltipTrigger asChild>
            <span tabIndex={hfImport ? undefined : 0}>
              <Button
                variant="outline"
                size="sm"
                onClick={submit}
                disabled={!hfImport || busy}
                title={hfImport ? "Import model metadata from Hugging Face" : undefined}
              >
                Import from HF
              </Button>
            </span>
          </TooltipTrigger>
          {!hfImport ? (
            <TooltipContent>Available when the backend is running</TooltipContent>
          ) : null}
        </Tooltip>
      </div>
      {status ? <p className="mt-1.5 text-[11.5px] text-dim">{status}</p> : null}
    </div>
  );
}
