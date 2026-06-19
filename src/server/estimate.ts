import { builtinCatalogue, estimateTokensPerSecond, getModel } from "@/lib/core";
import type { HardwareTier } from "@/lib/core";

export class EstimateError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "EstimateError";
  }
}

/**
 * Server wrapper for the tok/s estimate. Owns the (future) tunable tier table;
 * for now it defers to the core defaults. Resolves models from the built-in
 * catalogue (community/HF merge is handled elsewhere).
 */
export function estimateForModel(modelId: string, quant: string, tier: HardwareTier) {
  const model = getModel(builtinCatalogue, modelId);
  if (!model) throw new EstimateError(`Unknown model: ${modelId}`, 404);
  const { tokensPerSecond, approximate } = estimateTokensPerSecond(model, quant, tier);
  return { tokensPerSecond, tier, approximate };
}
