"use client";

import { useEffect, useRef, useState } from "react";
import { useSetup } from "@/hooks/useSetup";
import { encodeSetup, decodeSetup } from "@/lib/client/url-state";

const HASH_PREFIX = "#s=";

export function ShareImportControls() {
  const setup = useSetup((s) => s.setup);
  const importSetup = useSetup((s) => s.importSetup);
  const [status, setStatus] = useState<string>("");
  const fileInput = useRef<HTMLInputElement>(null);

  // Load a shared setup from the URL hash on mount.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const hash = window.location.hash;
    if (!hash.startsWith(HASH_PREFIX)) return;
    const result = decodeSetup(hash.slice(HASH_PREFIX.length));
    if (result.ok) {
      importSetup(result.setup);
    } else {
      setStatus("Ignored an invalid share link.");
    }
  }, [importSetup]);

  async function copyShareLink() {
    const url = `${window.location.origin}${window.location.pathname}${HASH_PREFIX}${encodeSetup(setup)}`;
    window.history.replaceState(null, "", url);
    try {
      await navigator.clipboard.writeText(url);
      setStatus("Share link copied.");
    } catch {
      setStatus("Share link is in the address bar.");
    }
  }

  function exportJson() {
    const blob = new Blob([JSON.stringify(setup, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "vramculus-setup.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function importFile(file: File) {
    try {
      const result = decodeJson(await file.text());
      setStatus(result);
    } catch {
      setStatus("Could not read that file.");
    }
  }

  function decodeJson(text: string): string {
    try {
      const result = importSetup(JSON.parse(text));
      return result.ok ? "Setup imported." : `Import failed: ${result.error}`;
    } catch {
      return "Import failed: not valid JSON.";
    }
  }

  const buttonClass =
    "rounded-md border border-border bg-panel-2 px-2.5 py-1.5 text-[12px] hover:border-accent hover:text-accent";

  return (
    <div className="mb-4">
      <div className="flex flex-wrap gap-1.5">
        <button type="button" className={buttonClass} onClick={copyShareLink}>
          Copy share link
        </button>
        <button type="button" className={buttonClass} onClick={exportJson}>
          Export JSON
        </button>
        <button type="button" className={buttonClass} onClick={() => fileInput.current?.click()}>
          Import JSON
        </button>
        <input
          ref={fileInput}
          type="file"
          accept="application/json"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void importFile(file);
            e.target.value = "";
          }}
        />
      </div>
      {status ? <p className="mt-1.5 text-[11.5px] text-dim">{status}</p> : null}
    </div>
  );
}
