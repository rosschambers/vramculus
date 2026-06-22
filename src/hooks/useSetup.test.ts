import { describe, it, expect, beforeEach } from "vitest";
import { useSetup } from "./useSetup";
import { defaultSetup } from "@/lib/core";

beforeEach(() => {
  useSetup.getState().reset();
});

describe("useSetup store", () => {
  it("starts from the default setup", () => {
    expect(useSetup.getState().setup.instances).toHaveLength(4);
  });

  it("sets the budget", () => {
    useSetup.getState().setBudget(48000);
    expect(useSetup.getState().setup.budgetMiB).toBe(48000);
  });

  it("sets the hardware tier", () => {
    useSetup.getState().setHardwareTier("consumer-gpu");
    expect(useSetup.getState().setup.hardwareTier).toBe("consumer-gpu");
  });

  it("adds and removes instances", () => {
    const before = useSetup.getState().setup.instances.length;
    useSetup.getState().addInstance();
    expect(useSetup.getState().setup.instances).toHaveLength(before + 1);
    useSetup.getState().removeInstance(before);
    expect(useSetup.getState().setup.instances).toHaveLength(before);
  });

  it("duplicates an instance right after the source", () => {
    useSetup.getState().updateInstance(0, { name: "alpha" });
    const before = useSetup.getState().setup.instances.length;
    useSetup.getState().duplicateInstance(0);
    const after = useSetup.getState().setup.instances;
    expect(after).toHaveLength(before + 1);
    expect(after[1].name).toBe("alpha");
    expect(after[1]).not.toBe(after[0]);
  });

  it("duplicateInstance is a no-op for an out-of-range index", () => {
    const len = useSetup.getState().setup.instances.length;
    useSetup.getState().duplicateInstance(99);
    expect(useSetup.getState().setup.instances).toHaveLength(len);
  });

  it("resets incompatible quant and disables vision when the model changes", () => {
    // instance 0 starts as Gemma (vision, Q4_K_XL); switch to a non-vision model
    useSetup.getState().updateInstance(0, { modelId: "openwebui-title-270m" });
    const inst = useSetup.getState().setup.instances[0];
    expect(inst.quant).toBe("Q8_0");
    expect(inst.vision).toBe(false);
  });

  it("loads a preset", () => {
    useSetup.getState().loadPreset("+ Creative 40B alongside");
    expect(
      useSetup.getState().setup.instances.some((i) => i.modelId === "qwen3.6-40b-deckard"),
    ).toBe(true);
  });

  it("imports a valid setup and rejects an invalid one without mutating", () => {
    const valid = defaultSetup();
    valid.budgetMiB = 64000;
    expect(useSetup.getState().importSetup(valid).ok).toBe(true);
    expect(useSetup.getState().setup.budgetMiB).toBe(64000);

    const before = useSetup.getState().setup;
    const result = useSetup.getState().importSetup({ junk: 1 });
    expect(result.ok).toBe(false);
    expect(useSetup.getState().setup).toBe(before);
  });
});
