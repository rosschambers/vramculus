export type KvType = "f16" | "q8_0" | "q4_0";

export type Arch = "dense" | "moe" | "swa" | "linear";

export type HardwareTier = "consumer-gpu" | "unified-apu" | "datacenter-gpu";

/** A model in the catalogue. Weight sizes are exact (real GGUF file sizes, MiB). */
export type ModelEntry = {
  id: string;
  displayName: string;
  /** quant label -> weight size in MiB (exact) */
  quants: Record<string, number>;
  /** vision projector size in MiB (0 if none) */
  mmproj: number;
  vision: boolean;
  arch: Arch;
  /** MiB of KV per token at f16; per-architecture coefficient */
  kvRate: number;
  /** compute-buffer baseline in MiB */
  base: number;
  /** total parameters, billions */
  params: number;
  /** active parameters, billions (= params for dense; expert subset for MoE) */
  activeParams: number;
  source?: "builtin" | "community" | "hf";
  /** true when arch was guessed because metadata was unavailable */
  archInferred?: boolean;
};

export type Catalogue = ModelEntry[];

export type InstanceConfig = {
  name: string;
  modelId: string;
  quant: string;
  slots: number;
  ctxPerSlot: number;
  kvType: KvType;
  vision: boolean;
  promptCache: boolean;
  thinking: boolean;
  enabled: boolean;
};

export type Setup = {
  version: 1;
  budgetMiB: number;
  hardwareTier?: HardwareTier;
  instances: InstanceConfig[];
};

/** A single memory figure with an honesty flag: exact (weights) vs estimated (KV+compute). */
export type Figure = { value: number; exact: boolean };

export type InstanceMemory = {
  weights: Figure;
  mmproj: Figure;
  kvCompute: Figure;
  total: Figure;
};

export type SetupRow = {
  instance: InstanceConfig;
  model: ModelEntry | undefined;
  memory: InstanceMemory;
};

export type SetupResult = {
  rows: SetupRow[];
  usedMiB: number;
  freeMiB: number;
  overBudget: boolean;
};

export type Warning = {
  id: string;
  severity: "error" | "warning";
  message: string;
  fix: string;
};

export type ParseResult<T> =
  | { ok: true; setup: T }
  | { ok: false; error: string };
