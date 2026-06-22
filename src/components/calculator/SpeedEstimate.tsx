import { estimateTokensPerSecond } from "@/lib/core";
import type { HardwareTier, ModelEntry } from "@/lib/core";
import { formatTokensPerSecond } from "@/lib/client/format";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

type Props = {
  model: ModelEntry | undefined;
  quant: string;
  tier: HardwareTier;
};

/**
 * Per-instance directional tok/s, computed in core (works offline).
 * Always labeled approximate — never a benchmark (R14).
 */
export function SpeedEstimate({ model, quant, tier }: Props) {
  if (!model) return null;
  const { tokensPerSecond } = estimateTokensPerSecond(model, quant, tier);

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="cursor-help font-mono text-[11.5px] text-warn">
          ≈ {formatTokensPerSecond(tokensPerSecond)} tok/s
        </span>
      </TooltipTrigger>
      <TooltipContent>
        Rough estimate, not a benchmark — varies widely by backend and hardware.
      </TooltipContent>
    </Tooltip>
  );
}
