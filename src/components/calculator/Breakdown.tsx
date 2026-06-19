import type { SetupRow } from "@/lib/core";
import { gb, gb2 } from "@/lib/client/format";

type Props = {
  rows: SetupRow[];
};

export function Breakdown({ rows }: Props) {
  return (
    <div>
      <table className="mt-4 w-full border-collapse text-[12.5px]">
        <thead>
          <tr className="text-dim">
            <th className="border-b border-border p-2 text-left text-[11px] font-medium uppercase">Instance</th>
            <th className="border-b border-border p-2 text-left text-[11px] font-medium uppercase">Model</th>
            <th className="border-b border-border p-2 text-right text-[11px] font-medium uppercase">Weights</th>
            <th className="border-b border-border p-2 text-right text-[11px] font-medium uppercase">mmproj</th>
            <th className="border-b border-border p-2 text-right text-[11px] font-medium uppercase">KV+compute*</th>
            <th className="border-b border-border p-2 text-right text-[11px] font-medium uppercase">Total</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className={row.instance.enabled ? "" : "opacity-40"}>
              <td className="border-b border-border p-2">{row.instance.name}</td>
              <td className="border-b border-border p-2">
                {row.instance.enabled
                  ? `${row.model?.displayName.split(" (")[0] ?? row.instance.modelId} ${row.instance.quant}`
                  : "(off)"}
              </td>
              <td className="border-b border-border p-2 text-right font-mono">{gb(row.memory.weights.value)}</td>
              <td className="border-b border-border p-2 text-right font-mono">{gb2(row.memory.mmproj.value)}</td>
              <td className="border-b border-border p-2 text-right font-mono text-warn">
                {row.memory.kvCompute.exact ? "" : "~"}
                {gb(row.memory.kvCompute.value)}
              </td>
              <td className="border-b border-border p-2 text-right font-mono">{gb(row.memory.total.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-[11.5px] leading-relaxed text-dim">
        Values in GB. Weights are exact file sizes. *KV+compute is estimated (∝ slots × context ×
        KV-type, calibrated to a measured anchor); sliding-window and linear-attention models grow
        KV sub-linearly at long context.
      </p>
    </div>
  );
}
