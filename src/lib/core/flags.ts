import { computeInstance, getModel } from "./memory";
import type { Catalogue, InstanceConfig, ModelEntry, Setup } from "./types";

/**
 * Generate llama-server flags for one instance (R8/R23).
 * Ported from prototype `updateOutput()`.
 */
export function generateLlamaFlags(
  instance: InstanceConfig,
  model: ModelEntry,
): string {
  const totalCtx = instance.slots * instance.ctxPerSlot;
  const perSlotK = instance.ctxPerSlot / 1024;
  const flags: string[] = [
    `--parallel ${instance.slots}`,
    `--ctx-size ${totalCtx}   # ${instance.slots} × ${perSlotK}K per slot`,
  ];

  if (instance.kvType !== "f16") {
    flags.push(`--cache-type-k ${instance.kvType} --cache-type-v ${instance.kvType}`);
  }
  if (model.vision && instance.vision) {
    flags.push(`--mmproj <model>-mmproj.gguf`);
  }
  if (!instance.promptCache) {
    flags.push(`--cache-ram 0   # disable prompt cache (needed for high concurrency at long context)`);
  }
  flags.push(`--jinja --temp 1.0 --top-k 64 --top-p 0.95 --min-p 0.0`);
  flags.push(`--chat-template-kwargs {"enable_thinking":${instance.thinking}}`);

  const memory = computeInstance(instance, model);
  const totalGb = (memory.total.value / 1024).toFixed(1);
  return (
    `# ${model.displayName} ${instance.quant}  (~${totalGb} GB)\n` +
    `llama-server --model <gguf> \\\n  ` +
    flags.join(" \\\n  ")
  );
}

/** Whole-setup command export: one invocation per enabled instance (R20). */
export function generateForBackend(setup: Setup, catalogue: Catalogue): string {
  return setup.instances
    .filter((instance) => instance.enabled)
    .map((instance) => {
      const model = getModel(catalogue, instance.modelId);
      if (!model) return `# ${instance.name}: unknown model ${instance.modelId}`;
      return generateLlamaFlags(instance, model);
    })
    .join("\n\n");
}
