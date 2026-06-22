"use client";

import { useSetup } from "@/hooks/useSetup";

export function BudgetInput() {
  const budget = useSetup((s) => s.setup.budgetMiB);
  const setBudget = useSetup((s) => s.setBudget);

  return (
    <label className="flex items-center gap-2">
      <span className="text-[12px] text-dim">Memory budget</span>
      <input
        aria-label="Memory budget"
        type="number"
        step={1024}
        value={budget}
        onChange={(e) => setBudget(Number(e.target.value) || 0)}
        className="w-24 rounded-md border border-input bg-panel-2 px-2 py-1.5 font-mono text-[13px] focus:outline-none focus:ring-2 focus:ring-ring"
      />
      <span className="text-[12px] text-dim">MiB</span>
    </label>
  );
}
