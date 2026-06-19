import { describe, it, expect } from "vitest";
import { computeInstance, computeSetup, getModel } from "./memory";
import { builtinCatalogue } from "./catalogue";
import type { InstanceConfig, Setup } from "./types";

const gemma = getModel(builtinCatalogue, "gemma-4-26b-a4b")!;
const title = getModel(builtinCatalogue, "openwebui-title-270m")!;

const agentic: InstanceConfig = {
  name: "agentic",
  modelId: "gemma-4-26b-a4b",
  quant: "Q4_K_XL",
  slots: 8,
  ctxPerSlot: 262144,
  kvType: "q4_0",
  vision: true,
  promptCache: false,
  thinking: true,
  enabled: true,
};

describe("computeInstance", () => {
  it("matches the Gemma calibration anchor (~28 GB)", () => {
    const m = computeInstance(agentic, gemma);
    expect(m.weights.value).toBe(14000);
    expect(m.weights.exact).toBe(true);
    expect(m.mmproj.value).toBe(1297);
    expect(m.kvCompute.exact).toBe(false);
    expect(m.total.value).toBeCloseTo(28301.49, 0);
  });

  it("matches the title-model fixture", () => {
    const inst: InstanceConfig = {
      name: "titles",
      modelId: "openwebui-title-270m",
      quant: "Q8_0",
      slots: 2,
      ctxPerSlot: 4096,
      kvType: "f16",
      vision: false,
      promptCache: true,
      thinking: false,
      enabled: true,
    };
    const m = computeInstance(inst, title);
    expect(m.weights.value).toBe(280);
    expect(m.mmproj.value).toBe(0);
    expect(m.total.value).toBeCloseTo(432.768, 2);
  });

  it("contributes zero when disabled", () => {
    const m = computeInstance({ ...agentic, enabled: false }, gemma);
    expect(m.total.value).toBe(0);
  });
});

describe("computeSetup", () => {
  it("reports used, free, and over-budget", () => {
    const setup: Setup = {
      version: 1,
      budgetMiB: 24000,
      instances: [agentic],
    };
    const result = computeSetup(setup, builtinCatalogue);
    expect(result.usedMiB).toBeCloseTo(28301.49, 0);
    expect(result.freeMiB).toBeLessThan(0);
    expect(result.overBudget).toBe(true);
    expect(result.rows).toHaveLength(1);
  });

  it("is within budget for a small setup", () => {
    const setup: Setup = {
      version: 1,
      budgetMiB: 115200,
      instances: [agentic],
    };
    const result = computeSetup(setup, builtinCatalogue);
    expect(result.overBudget).toBe(false);
    expect(result.freeMiB).toBeGreaterThan(0);
  });
});
