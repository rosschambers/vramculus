import type { HardwareTier } from "@/lib/core";

export const DEFAULT_HARDWARE_TIER: HardwareTier = "unified-apu";

export const TIER_LABELS: Record<HardwareTier, string> = {
  "consumer-gpu": "Consumer GPU",
  "unified-apu": "Unified-memory APU",
  "datacenter-gpu": "Datacenter GPU",
};

export const TIER_ORDER: HardwareTier[] = [
  "consumer-gpu",
  "unified-apu",
  "datacenter-gpu",
];
