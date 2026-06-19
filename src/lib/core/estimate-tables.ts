import type { HardwareTier } from "./types";

/**
 * First-pass, calibratable coefficients for the directional tok/s estimate (R14).
 * These are estimates, not benchmarks. Tune against measured data over time.
 */

export type TierCoefficients = {
  /** memory bandwidth in GB/s */
  bandwidthGBps: number;
  /** fraction of bandwidth realized in practice */
  efficiency: number;
};

export const HARDWARE_TIERS: Record<HardwareTier, TierCoefficients> = {
  // RTX 3090 ≈ 936 GB/s, 4090 ≈ 1008 GB/s
  "consumer-gpu": { bandwidthGBps: 900, efficiency: 0.8 },
  // Ryzen AI Max ≈ 256 GB/s; Apple M-Max ≈ 400, M-Ultra ≈ 800 (coarse middle)
  "unified-apu": { bandwidthGBps: 256, efficiency: 0.75 },
  // A100 ≈ 2039 GB/s, H100 ≈ 3350 GB/s
  "datacenter-gpu": { bandwidthGBps: 2000, efficiency: 0.85 },
};

/** Effective bytes per weight by quant family (includes metadata overhead). */
const QUANT_BYTES: { pattern: RegExp; bytes: number }[] = [
  { pattern: /^(f16|bf16|fp16)$/, bytes: 2.0 },
  { pattern: /q8/, bytes: 1.06 },
  { pattern: /q6/, bytes: 0.82 },
  { pattern: /q5/, bytes: 0.69 },
  { pattern: /i?q4/, bytes: 0.56 },
  { pattern: /i?q3/, bytes: 0.43 },
  { pattern: /i?q2/, bytes: 0.33 },
];

const FALLBACK_BYTES = 0.56;

export function bytesPerWeight(quant: string): number {
  const q = quant.toLowerCase();
  for (const { pattern, bytes } of QUANT_BYTES) {
    if (pattern.test(q)) return bytes;
  }
  return FALLBACK_BYTES;
}
