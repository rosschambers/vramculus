import { describe, it, expect } from "vitest";
import { bytesPerWeight, HARDWARE_TIERS } from "./estimate-tables";

describe("bytesPerWeight", () => {
  it("maps quant families to effective bytes per weight", () => {
    expect(bytesPerWeight("f16")).toBe(2.0);
    expect(bytesPerWeight("bf16")).toBe(2.0);
    expect(bytesPerWeight("Q8_0")).toBe(1.06);
    expect(bytesPerWeight("Q6_K")).toBe(0.82);
    expect(bytesPerWeight("Q5_K_M")).toBe(0.69);
    expect(bytesPerWeight("Q4_K_M")).toBe(0.56);
    expect(bytesPerWeight("IQ4_XS")).toBe(0.56);
    expect(bytesPerWeight("Q3_K_M")).toBe(0.43);
    expect(bytesPerWeight("IQ2_M")).toBe(0.33);
  });

  it("is case-insensitive", () => {
    expect(bytesPerWeight("q4_k_m")).toBe(0.56);
  });

  it("falls back for unknown labels", () => {
    expect(bytesPerWeight("mystery")).toBe(0.56);
  });
});

describe("HARDWARE_TIERS", () => {
  it("has the documented coefficients", () => {
    expect(HARDWARE_TIERS["consumer-gpu"]).toEqual({ bandwidthGBps: 900, efficiency: 0.8 });
    expect(HARDWARE_TIERS["unified-apu"]).toEqual({ bandwidthGBps: 256, efficiency: 0.75 });
    expect(HARDWARE_TIERS["datacenter-gpu"]).toEqual({ bandwidthGBps: 2000, efficiency: 0.85 });
  });
});
