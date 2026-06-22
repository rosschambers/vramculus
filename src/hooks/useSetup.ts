import { create } from "zustand";
import { defaultSetup, getModel, parseSetup, presets } from "@/lib/core";
import type { HardwareTier, InstanceConfig, Setup } from "@/lib/core";
import { useCatalogue } from "./useCatalogue";

function catalogue() {
  return useCatalogue.getState().catalogue;
}

type SetupStore = {
  setup: Setup;
  setBudget: (mib: number) => void;
  setHardwareTier: (tier: HardwareTier) => void;
  addInstance: () => void;
  duplicateInstance: (index: number) => void;
  removeInstance: (index: number) => void;
  updateInstance: (index: number, patch: Partial<InstanceConfig>) => void;
  loadPreset: (name: string) => void;
  importSetup: (input: unknown) => { ok: boolean; error?: string };
  reset: () => void;
};

function newInstance(): InstanceConfig {
  const model = catalogue()[0];
  return {
    name: "instance",
    modelId: model.id,
    quant: Object.keys(model.quants)[0],
    slots: 1,
    ctxPerSlot: 8192,
    kvType: "q4_0",
    vision: false,
    promptCache: true,
    thinking: false,
    enabled: true,
  };
}

/** Apply a patch to an instance, reconciling model-dependent fields. */
function reconcile(instance: InstanceConfig, patch: Partial<InstanceConfig>): InstanceConfig {
  const next = { ...instance, ...patch };
  if (patch.modelId && patch.modelId !== instance.modelId) {
    const model = getModel(catalogue(), patch.modelId);
    if (model) {
      if (!model.quants[next.quant]) next.quant = Object.keys(model.quants)[0];
      if (!model.vision) next.vision = false;
    }
  }
  return next;
}

export const useSetup = create<SetupStore>((set) => ({
  setup: defaultSetup(),

  setBudget: (mib) => set((s) => ({ setup: { ...s.setup, budgetMiB: mib } })),

  setHardwareTier: (tier) => set((s) => ({ setup: { ...s.setup, hardwareTier: tier } })),

  addInstance: () =>
    set((s) => ({
      setup: { ...s.setup, instances: [...s.setup.instances, newInstance()] },
    })),

  duplicateInstance: (index) =>
    set((s) => {
      const source = s.setup.instances[index];
      if (!source) return s;
      const copy: InstanceConfig = { ...source };
      const instances = [...s.setup.instances];
      instances.splice(index + 1, 0, copy);
      return { setup: { ...s.setup, instances } };
    }),

  removeInstance: (index) =>
    set((s) => ({
      setup: {
        ...s.setup,
        instances: s.setup.instances.filter((_, i) => i !== index),
      },
    })),

  updateInstance: (index, patch) =>
    set((s) => ({
      setup: {
        ...s.setup,
        instances: s.setup.instances.map((inst, i) =>
          i === index ? reconcile(inst, patch) : inst,
        ),
      },
    })),

  loadPreset: (name) => {
    const factory = presets[name];
    if (factory) set({ setup: factory() });
  },

  importSetup: (input) => {
    const result = parseSetup(input);
    if (result.ok) {
      set({ setup: result.setup });
      return { ok: true };
    }
    return { ok: false, error: result.error };
  },

  reset: () => set({ setup: defaultSetup() }),
}));
