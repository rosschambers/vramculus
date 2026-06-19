import { computeSetup } from "./memory";
import type { Catalogue, InstanceConfig, Setup, Warning } from "./types";

type Rule = {
  id: string;
  severity: Warning["severity"];
  message: string;
  fix: string;
  /** true if this enabled instance triggers the rule */
  test: (instance: InstanceConfig) => boolean;
};

/**
 * Per-instance rules, seeded from the prototype's real findings (R11).
 * Over-budget is handled separately because it depends on the whole setup.
 */
const instanceRules: Rule[] = [
  {
    id: "prompt-cache-crash",
    severity: "warning",
    message:
      "High concurrency at long context with the prompt cache on crashed on the 2nd request in testing.",
    fix: "Disable the prompt cache (--cache-ram 0) or reduce slots.",
    test: (i) => i.slots >= 8 && i.ctxPerSlot >= 262144 && i.promptCache,
  },
  {
    id: "f16-kv-oom",
    severity: "warning",
    message: "f16 KV at long context with many slots tends to OOM.",
    fix: "Use q4_0 KV cache for long context.",
    test: (i) => i.kvType === "f16" && i.ctxPerSlot >= 262144 && i.slots >= 6,
  },
];

export function warnings(setup: Setup, catalogue: Catalogue): Warning[] {
  const result: Warning[] = [];

  const { overBudget, freeMiB } = computeSetup(setup, catalogue);
  if (overBudget) {
    result.push({
      id: "over-budget",
      severity: "error",
      message: `Over budget by ${(-freeMiB / 1024).toFixed(1)} GB — this will fail to load.`,
      fix: "Reduce quant, context, slots, or remove an instance.",
    });
  }

  for (const instance of setup.instances) {
    if (!instance.enabled) continue;
    for (const rule of instanceRules) {
      if (rule.test(instance)) {
        result.push({
          id: rule.id,
          severity: rule.severity,
          message: `${instance.name}: ${rule.message}`,
          fix: rule.fix,
        });
      }
    }
  }

  return result;
}
