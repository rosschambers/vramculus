import type { SetupRow, Warning } from "@/lib/core";
import { WarningList } from "./WarningList";
import { BudgetBar } from "./BudgetBar";
import { Summary } from "./Summary";

type Props = {
  rows: SetupRow[];
  usedMiB: number;
  freeMiB: number;
  budgetMiB: number;
  overBudget: boolean;
  warnings: Warning[];
};

export function VerdictPanel({ rows, usedMiB, freeMiB, budgetMiB, overBudget, warnings }: Props) {
  return (
    <div className="flex flex-col gap-4 rounded-lg border border-border bg-panel p-4">
      <WarningList warnings={warnings} />
      <BudgetBar rows={rows} budgetMiB={budgetMiB} usedMiB={usedMiB} />
      <Summary usedMiB={usedMiB} freeMiB={freeMiB} budgetMiB={budgetMiB} overBudget={overBudget} />
    </div>
  );
}
