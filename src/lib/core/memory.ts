import type {
  Catalogue,
  InstanceConfig,
  InstanceMemory,
  KvType,
  ModelEntry,
  Setup,
  SetupResult,
} from "./types";

/** KV size multiplier by cache quantization, relative to f16. */
export const kvQuantFactor: Record<KvType, number> = {
  f16: 1.0,
  q8_0: 0.55,
  q4_0: 0.28,
};

export function getModel(
  catalogue: Catalogue,
  id: string,
): ModelEntry | undefined {
  return catalogue.find((m) => m.id === id);
}

const zero: InstanceMemory = {
  weights: { value: 0, exact: true },
  mmproj: { value: 0, exact: true },
  kvCompute: { value: 0, exact: false },
  total: { value: 0, exact: false },
};

/**
 * Memory for one instance, in MiB. Ported from prototype `instMem()`.
 * Weights are exact (real file size); KV+compute is estimated.
 */
export function computeInstance(
  instance: InstanceConfig,
  model: ModelEntry | undefined,
): InstanceMemory {
  if (!instance.enabled || !model) return zero;

  const weights = model.quants[instance.quant] ?? Object.values(model.quants)[0] ?? 0;
  const mmproj = instance.vision && model.vision ? model.mmproj : 0;
  const totalTokens = instance.slots * instance.ctxPerSlot;
  const kv = model.kvRate * totalTokens * kvQuantFactor[instance.kvType];
  const compute = model.base;
  const kvCompute = kv + compute;
  const total = weights + mmproj + kvCompute;

  return {
    weights: { value: weights, exact: true },
    mmproj: { value: mmproj, exact: true },
    kvCompute: { value: kvCompute, exact: false },
    total: { value: total, exact: false },
  };
}

/** Memory for a whole setup against its budget. */
export function computeSetup(setup: Setup, catalogue: Catalogue): SetupResult {
  const rows = setup.instances.map((instance) => {
    const model = getModel(catalogue, instance.modelId);
    return { instance, model, memory: computeInstance(instance, model) };
  });
  const usedMiB = rows.reduce((sum, r) => sum + r.memory.total.value, 0);
  const freeMiB = setup.budgetMiB - usedMiB;
  return { rows, usedMiB, freeMiB, overBudget: freeMiB < 0 };
}
