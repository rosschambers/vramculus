"use client";

import { useState } from "react";

type Props = {
  command: string;
};

export function FlagOutput({ command }: Props) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(command);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {
      // clipboard unavailable — no-op
    }
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={copy}
        className="absolute right-2 top-2 rounded-md border border-border bg-panel-2 px-2.5 py-1 text-[11px] hover:border-accent"
      >
        {copied ? "Copied!" : "Copy"}
      </button>
      <pre className="m-0 overflow-x-auto whitespace-pre-wrap rounded-lg border border-border bg-[#0a0d12] p-3.5 font-mono text-[12px]">
        {command}
      </pre>
    </div>
  );
}
