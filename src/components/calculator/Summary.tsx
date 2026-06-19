import { gb } from "@/lib/client/format";

type Props = {
  usedMiB: number;
  freeMiB: number;
  budgetMiB: number;
  overBudget: boolean;
};

export function Summary({ usedMiB, freeMiB, budgetMiB, overBudget }: Props) {
  return (
    <div className="font-mono text-[13px]">
      <span className={`text-[22px] font-bold ${overBudget ? "text-bad" : "text-good"}`}>
        {gb(usedMiB)} GB
      </span>{" "}
      used of {gb(budgetMiB)} GB &nbsp;·&nbsp;{" "}
      <span className={overBudget ? "text-bad" : "text-good"}>
        {overBudget ? `OVER by ${gb(-freeMiB)} GB` : `${gb(freeMiB)} GB free`}
      </span>
    </div>
  );
}
