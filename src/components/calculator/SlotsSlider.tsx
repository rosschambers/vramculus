"use client";

import { Slider } from "@/components/ui/slider";
import { SLOTS_MIN, SLOTS_MAX } from "@/lib/client/controls";

export function SlotsSlider({
  value,
  onChange,
}: {
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <span className="text-[11px] uppercase tracking-wide text-dim">Slots (parallel)</span>
        <span className="font-mono text-[12px] text-text">{value}</span>
      </div>
      <Slider
        aria-label="Slots (parallel)"
        min={SLOTS_MIN}
        max={SLOTS_MAX}
        step={1}
        value={[value]}
        onValueChange={([v]) => onChange(v)}
      />
    </div>
  );
}
