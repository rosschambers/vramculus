/** Pure helpers for slider/segmented controls. No React/Node/lib/core imports. */

export const CTX_OPTIONS = [2048, 4096, 8192, 16384, 32768, 65536, 131072, 262144];

export const SLOTS_MIN = 1;
export const SLOTS_MAX = 16;

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/** Index of the nearest context option (exact match → its index; else closest). */
export function ctxIndex(tokens: number): number {
  let best = 0;
  let bestDiff = Infinity;
  for (let i = 0; i < CTX_OPTIONS.length; i++) {
    const diff = Math.abs(CTX_OPTIONS[i] - tokens);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = i;
    }
  }
  return best;
}

export function ctxFromIndex(index: number): number {
  return CTX_OPTIONS[clamp(Math.round(index), 0, CTX_OPTIONS.length - 1)];
}
