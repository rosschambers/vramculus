"use client";

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { KvType } from "@/lib/core";

const KV_OPTIONS: KvType[] = ["f16", "q8_0", "q4_0"];

export function KvTypeToggle({
  value,
  onChange,
}: {
  value: KvType;
  onChange: (v: KvType) => void;
}) {
  return (
    <ToggleGroup
      type="single"
      value={value}
      onValueChange={(v) => {
        if (v) onChange(v as KvType);
      }}
      aria-label="KV cache type"
      className="justify-start"
    >
      {KV_OPTIONS.map((k) => (
        <ToggleGroupItem key={k} value={k}>
          {k}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
