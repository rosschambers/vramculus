import { z } from "zod";
import type { ParseResult, Setup } from "./types";

export const kvTypeSchema = z.enum(["f16", "q8_0", "q4_0"]);
export const archSchema = z.enum(["dense", "moe", "swa", "linear"]);
export const hardwareTierSchema = z.enum([
  "consumer-gpu",
  "unified-apu",
  "datacenter-gpu",
]);

export const modelEntrySchema = z.object({
  id: z.string().min(1),
  displayName: z.string().min(1),
  quants: z.record(z.string(), z.number().positive()),
  mmproj: z.number().min(0),
  vision: z.boolean(),
  arch: archSchema,
  kvRate: z.number().min(0),
  base: z.number().min(0),
  params: z.number().min(0),
  activeParams: z.number().min(0),
  source: z.enum(["builtin", "community", "hf"]).optional(),
  archInferred: z.boolean().optional(),
});

export const instanceConfigSchema = z.object({
  name: z.string(),
  modelId: z.string().min(1),
  quant: z.string().min(1),
  slots: z.number().int().min(1),
  ctxPerSlot: z.number().int().min(1),
  kvType: kvTypeSchema,
  vision: z.boolean(),
  promptCache: z.boolean(),
  thinking: z.boolean(),
  enabled: z.boolean(),
});

export const setupSchema = z.object({
  version: z.literal(1),
  budgetMiB: z.number().positive(),
  hardwareTier: hardwareTierSchema.optional(),
  instances: z.array(instanceConfigSchema),
});

export const catalogueSchema = z.array(modelEntrySchema);

/** Validate untrusted input into a Setup. Never throws. */
export function parseSetup(input: unknown): ParseResult<Setup> {
  const result = setupSchema.safeParse(input);
  if (result.success) {
    return { ok: true, setup: result.data };
  }
  return { ok: false, error: result.error.issues.map((i) => i.message).join("; ") };
}
