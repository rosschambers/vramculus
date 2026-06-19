import { HARDWARE_TIERS, bytesPerWeight } from "./estimate-tables";
import type { HardwareTier, ModelEntry } from "./types";

export type SpeedEstimate = {
  tokensPerSecond: number;
  approximate: true;
};

/**
 * Directional tokens-per-second estimate (R14). Memory-bandwidth roofline:
 * decode streams the active weights from memory once per token, so
 * tok/s ≈ (bandwidth × efficiency) / (activeParams × bytesPerWeight).
 *
 * This is an estimate, never a benchmark — callers must label it approximate.
 */
export function estimateTokensPerSecond(
  model: ModelEntry,
  quant: string,
  tier: HardwareTier,
): SpeedEstimate {
  if (model.activeParams <= 0) return { tokensPerSecond: 0, approximate: true };

  const { bandwidthGBps, efficiency } = HARDWARE_TIERS[tier];
  const activeBytesPerToken = model.activeParams * 1e9 * bytesPerWeight(quant);
  const bandwidthBytesPerSecond = bandwidthGBps * 1e9;
  const tokensPerSecond = (bandwidthBytesPerSecond * efficiency) / activeBytesPerToken;

  return { tokensPerSecond, approximate: true };
}
