import { describe, it, expect } from "vitest";
import { parseSetup, setupSchema } from "./schema";
import type { Setup } from "./types";

const validSetup: Setup = {
  version: 1,
  budgetMiB: 115200,
  instances: [
    {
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
    },
  ],
};

describe("setupSchema", () => {
  it("accepts a valid setup", () => {
    expect(setupSchema.safeParse(validSetup).success).toBe(true);
  });

  it("rejects a negative budget", () => {
    const bad = { ...validSetup, budgetMiB: -1 };
    expect(setupSchema.safeParse(bad).success).toBe(false);
  });

  it("rejects an unknown kvType", () => {
    const bad = {
      ...validSetup,
      instances: [{ ...validSetup.instances[0], kvType: "q2_0" }],
    };
    expect(setupSchema.safeParse(bad).success).toBe(false);
  });

  it("rejects a missing modelId", () => {
    const inst = { ...validSetup.instances[0] } as Record<string, unknown>;
    delete inst.modelId;
    const bad = { ...validSetup, instances: [inst] };
    expect(setupSchema.safeParse(bad).success).toBe(false);
  });
});

describe("parseSetup", () => {
  it("round-trips a valid setup", () => {
    const json = JSON.parse(JSON.stringify(validSetup));
    const result = parseSetup(json);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.setup).toEqual(validSetup);
  });

  it("returns an error (never throws) for invalid input", () => {
    const result = parseSetup({ nonsense: true });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(typeof result.error).toBe("string");
  });
});
