"use client";

import { Slider } from "@/components/ui/slider";
import { CTX_OPTIONS, ctxIndex, ctxFromIndex } from "@/lib/client/controls";
import { ctxLabel } from "@/lib/client/format";

export function ContextSlider({
  value,
  onChange,
}: {
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <span className="text-[11px] uppercase tracking-wide text-dim">Context / slot</span>
        <span className="font-mono text-[12px] text-text">{ctxLabel(value)}</span>
      </div>
      <Slider
        aria-label="Context per slot"
        min={0}
        max={CTX_OPTIONS.length - 1}
        step={1}
        value={[ctxIndex(value)]}
        onValueChange={([i]) => onChange(ctxFromIndex(i))}
      />
    </div>
  );
}
