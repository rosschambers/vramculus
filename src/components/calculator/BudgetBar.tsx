import type { SetupRow } from "@/lib/core";
import { gb } from "@/lib/client/format";
import { instanceColor } from "./colors";

type Props = {
  rows: SetupRow[];
  budgetMiB: number;
  usedMiB: number;
};

export function BudgetBar({ rows, budgetMiB, usedMiB }: Props) {
  const scaleMax = Math.max(budgetMiB, usedMiB) || 1;
  const freeMiB = budgetMiB - usedMiB;

  return (
    <div>
      <div
        className="flex h-[54px] overflow-hidden rounded-lg border border-border bg-panel"
        role="img"
        aria-label={`${gb(usedMiB)} GB used of ${gb(budgetMiB)} GB budget`}
      >
        {rows.map((row, i) =>
          row.memory.total.value > 0 ? (
            <div
              key={i}
              className="h-full transition-[width] duration-150 motion-reduce:transition-none"
              style={{
                width: `${(row.memory.total.value / scaleMax) * 100}%`,
                background: instanceColor(i),
              }}
              title={`${row.instance.name}: ${gb(row.memory.total.value)} GB`}
            />
          ) : null,
        )}
        {freeMiB > 0 ? (
          <div
            className="h-full bg-panel"
            style={{ width: `${(freeMiB / scaleMax) * 100}%` }}
            title={`free: ${gb(freeMiB)} GB`}
          />
        ) : null}
      </div>
      <div className="mt-1 flex justify-between font-mono text-[11px] text-dim">
        <span>0</span>
        <span>budget {gb(budgetMiB)} GB</span>
        <span>{gb(scaleMax)} GB</span>
      </div>
    </div>
  );
}
