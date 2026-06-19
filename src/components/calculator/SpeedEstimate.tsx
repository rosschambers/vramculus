import { estimateTokensPerSecond } from "@/lib/core";
import type { HardwareTier, ModelEntry } from "@/lib/core";

type Props = {
  model: ModelEntry | undefined;
  quant: string;
  tier: HardwareTier;
};

function format(tps: number): string {
  return tps >= 10 ? Math.round(tps).toString() : tps.toFixed(1);
}

/**
 * Per-instance directional tok/s, computed in core (works offline).
 * Always labeled approximate — never a benchmark (R14).
 */
export function SpeedEstimate({ model, quant, tier }: Props) {
  if (!model) return null;
  const { tokensPerSecond } = estimateTokensPerSecond(model, quant, tier);

  return (
    <span
      className="font-mono text-[11.5px] text-warn"
      title="Rough estimate, not a benchmark — varies widely by backend and hardware."
    >
      ≈ {format(tokensPerSecond)} tok/s
    </span>
  );
}
