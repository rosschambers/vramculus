import { describe, it, expect } from "vitest";
import { warnings } from "./warnings";
import { builtinCatalogue } from "./index";
import type { InstanceConfig, Setup } from "./types";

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

function ids(setup: Setup): string[] {
  return warnings(setup, builtinCatalogue).map((w) => w.id);
}

describe("warnings", () => {
  it("flags over-budget setups", () => {
    const setup: Setup = { version: 1, budgetMiB: 24000, instances: [agentic] };
    expect(ids(setup)).toContain("over-budget");
  });

  it("flags prompt cache on at high concurrency + long context", () => {
    const setup: Setup = {
      version: 1,
      budgetMiB: 115200,
      instances: [{ ...agentic, promptCache: true }],
    };
    expect(ids(setup)).toContain("prompt-cache-crash");
  });

  it("flags f16 KV at long context with many slots", () => {
    const setup: Setup = {
      version: 1,
      budgetMiB: 200000,
      instances: [{ ...agentic, kvType: "f16" }],
    };
    expect(ids(setup)).toContain("f16-kv-oom");
  });

  it("returns no warnings for a safe within-budget setup", () => {
    const setup: Setup = {
      version: 1,
      budgetMiB: 115200,
      instances: [
        {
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
        },
      ],
    };
    expect(warnings(setup, builtinCatalogue)).toEqual([]);
  });
});
