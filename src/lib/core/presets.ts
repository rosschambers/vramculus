import type { InstanceConfig, Setup } from "./types";

const FRAME_BUDGET_MIB = 115200;

function frameInstances(): InstanceConfig[] {
  return [
    {
      name: "agentic (8081)",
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
    {
      name: "one-shot (8083)",
      modelId: "gemma-4-12b",
      quant: "Q4_K_M",
      slots: 4,
      ctxPerSlot: 32768,
      kvType: "q4_0",
      vision: true,
      promptCache: true,
      thinking: false,
      enabled: true,
    },
    {
      name: "titles (8082)",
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
    {
      name: "embeddings (8084)",
      modelId: "qwen3-embedding-4b",
      quant: "Q4_K_M",
      slots: 4,
      ctxPerSlot: 2048,
      kvType: "f16",
      vision: false,
      promptCache: true,
      thinking: false,
      enabled: true,
    },
  ];
}

export function defaultSetup(): Setup {
  return { version: 1, budgetMiB: FRAME_BUDGET_MIB, instances: frameInstances() };
}

/** Named whole-setup presets (R7), ported from prototype `PRESETS`. */
export const presets: Record<string, () => Setup> = {
  "Current frame": () => defaultSetup(),
  "Agentic 8×256K": () => {
    const s = defaultSetup();
    Object.assign(s.instances[0], {
      slots: 8,
      ctxPerSlot: 262144,
      kvType: "q4_0",
      promptCache: false,
    });
    return s;
  },
  "Agentic 6×256K": () => {
    const s = defaultSetup();
    Object.assign(s.instances[0], {
      slots: 6,
      ctxPerSlot: 262144,
      kvType: "q4_0",
      promptCache: true,
    });
    return s;
  },
  "Big dense Qwen 27B Q8": () => {
    const s = defaultSetup();
    Object.assign(s.instances[0], {
      modelId: "qwen3.6-27b",
      quant: "Q8_0",
      slots: 8,
      ctxPerSlot: 262144,
      kvType: "f16",
    });
    return s;
  },
  "+ Creative 40B alongside": () => {
    const s = defaultSetup();
    s.instances.push({
      name: "creative (40B)",
      modelId: "qwen3.6-40b-deckard",
      quant: "Q5_K_M",
      slots: 2,
      ctxPerSlot: 65536,
      kvType: "q4_0",
      vision: true,
      promptCache: true,
      thinking: false,
      enabled: true,
    });
    return s;
  },
};

export const presetNames: string[] = Object.keys(presets);
