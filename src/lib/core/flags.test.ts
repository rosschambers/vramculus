import { describe, it, expect } from "vitest";
import { generateLlamaFlags, generateForBackend } from "./flags";
import { builtinCatalogue, getModel } from "./index";
import type { InstanceConfig, Setup } from "./types";

const gemma = getModel(builtinCatalogue, "gemma-4-26b-a4b")!;
const embed = getModel(builtinCatalogue, "qwen3-embedding-4b")!;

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

describe("generateLlamaFlags", () => {
  const flags = generateLlamaFlags(agentic, gemma);

  it("emits parallel and total ctx-size", () => {
    expect(flags).toContain("--parallel 8");
    expect(flags).toContain("--ctx-size 2097152");
  });

  it("emits cache-type only when KV is quantized", () => {
    expect(flags).toContain("--cache-type-k q4_0");
    expect(flags).toContain("--cache-type-v q4_0");
    const f16 = generateLlamaFlags({ ...agentic, kvType: "f16" }, gemma);
    expect(f16).not.toContain("--cache-type-k");
  });

  it("emits mmproj only for vision models with vision on", () => {
    expect(flags).toContain("--mmproj");
    const noVision = generateLlamaFlags(
      { ...agentic, modelId: "qwen3-embedding-4b", quant: "Q4_K_M", vision: false },
      embed,
    );
    expect(noVision).not.toContain("--mmproj");
  });

  it("emits cache-ram 0 only when prompt cache is off", () => {
    expect(flags).toContain("--cache-ram 0");
    const cacheOn = generateLlamaFlags({ ...agentic, promptCache: true }, gemma);
    expect(cacheOn).not.toContain("--cache-ram 0");
  });

  it("emits the thinking flag in the right form", () => {
    expect(flags).toContain('--chat-template-kwargs {"enable_thinking":true}');
    const off = generateLlamaFlags({ ...agentic, thinking: false }, gemma);
    expect(off).toContain('--chat-template-kwargs {"enable_thinking":false}');
  });
});

describe("generateForBackend", () => {
  it("emits one invocation per enabled instance", () => {
    const setup: Setup = {
      version: 1,
      budgetMiB: 115200,
      instances: [
        agentic,
        { ...agentic, name: "off-one", enabled: false },
      ],
    };
    const out = generateForBackend(setup, builtinCatalogue);
    expect(out.match(/llama-server/g)).toHaveLength(1);
  });
});
