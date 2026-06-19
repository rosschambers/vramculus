import type { Warning } from "@/lib/core";

type Props = {
  warnings: Warning[];
};

export function WarningList({ warnings }: Props) {
  if (warnings.length === 0) return null;

  return (
    <div className="mb-4 rounded-lg border border-bad bg-[rgba(248,81,73,0.1)] p-3 text-[12.5px] text-bad">
      <ul className="space-y-1">
        {warnings.map((warning) => (
          <li key={warning.id}>
            <span aria-hidden>⚠ </span>
            {warning.message} <span className="text-dim">→ {warning.fix}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
