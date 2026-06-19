"use client";

import { useSetup } from "@/hooks/useSetup";
import { DEFAULT_HARDWARE_TIER, TIER_LABELS, TIER_ORDER } from "@/lib/client/tier";
import type { HardwareTier } from "@/lib/core";

export function HardwareTierSelect() {
  const tier = useSetup((s) => s.setup.hardwareTier ?? DEFAULT_HARDWARE_TIER);
  const setHardwareTier = useSetup((s) => s.setHardwareTier);

  return (
    <label className="mb-4 flex items-center gap-2.5">
      <span className="text-[12px] text-dim">Hardware tier</span>
      <select
        className="rounded-md border border-border bg-panel-2 px-2 py-1.5 text-[12.5px]"
        value={tier}
        onChange={(e) => setHardwareTier(e.target.value as HardwareTier)}
      >
        {TIER_ORDER.map((t) => (
          <option key={t} value={t}>
            {TIER_LABELS[t]}
          </option>
        ))}
      </select>
    </label>
  );
}
