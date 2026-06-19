import { describe, it, expect } from "vitest";
import { estimateTokensPerSecond } from "./estimate";
import { builtinCatalogue, getModel } from "./index";

const gemmaMoe = getModel(builtinCatalogue, "gemma-4-26b-a4b")!;
const dense27 = getModel(builtinCatalogue, "qwen3.6-27b")!;

describe("estimateTokensPerSecond", () => {
  it("estimates a fast MoE (active 4B) on a unified APU", () => {
    const r = estimateTokensPerSecond(gemmaMoe, "Q4_K_XL", "unified-apu");
    expect(r.tokensPerSecond).toBeCloseTo(85.7, 0);
    expect(r.approximate).toBe(true);
  });

  it("estimates a slow dense 27B on a unified APU", () => {
    const r = estimateTokensPerSecond(dense27, "Q8_0", "unified-apu");
    expect(r.tokensPerSecond).toBeCloseTo(6.7, 0);
  });

  it("the MoE is much faster than the dense model at the same tier", () => {
    const moe = estimateTokensPerSecond(gemmaMoe, "Q4_K_XL", "unified-apu").tokensPerSecond;
    const dense = estimateTokensPerSecond(dense27, "Q8_0", "unified-apu").tokensPerSecond;
    expect(moe).toBeGreaterThan(dense * 5);
  });

  it("guards against zero active params", () => {
    const r = estimateTokensPerSecond(
      { ...gemmaMoe, activeParams: 0 },
      "Q4_K_XL",
      "unified-apu",
    );
    expect(r.tokensPerSecond).toBe(0);
  });
});
