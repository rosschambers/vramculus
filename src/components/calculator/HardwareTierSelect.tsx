"use client";

import { useSetup } from "@/hooks/useSetup";
import { DEFAULT_HARDWARE_TIER, TIER_LABELS, TIER_ORDER } from "@/lib/client/tier";
import type { HardwareTier } from "@/lib/core";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function HardwareTierSelect() {
  const tier = useSetup((s) => s.setup.hardwareTier ?? DEFAULT_HARDWARE_TIER);
  const setHardwareTier = useSetup((s) => s.setHardwareTier);

  return (
    <label className="flex items-center gap-2">
      <span className="text-[12px] text-dim">Hardware tier</span>
      <Select value={tier} onValueChange={(v) => setHardwareTier(v as HardwareTier)}>
        <SelectTrigger aria-label="Hardware tier" className="w-48">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {TIER_ORDER.map((t) => (
            <SelectItem key={t} value={t}>
              {TIER_LABELS[t]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </label>
  );
}
