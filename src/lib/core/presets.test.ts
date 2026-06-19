import { describe, it, expect } from "vitest";
import { presets, defaultSetup, presetNames } from "./presets";
import { setupSchema } from "./schema";

describe("presets", () => {
  it("exposes named preset factories", () => {
    expect(presetNames).toContain("Current frame");
    expect(presetNames.length).toBeGreaterThan(1);
  });

  it("every preset produces a schema-valid Setup", () => {
    for (const name of presetNames) {
      const setup = presets[name]();
      expect(setupSchema.safeParse(setup).success).toBe(true);
    }
  });

  it("defaultSetup has the four frame instances and a budget", () => {
    const setup = defaultSetup();
    expect(setup.instances).toHaveLength(4);
    expect(setup.budgetMiB).toBe(115200);
  });

  it("returns independent copies (no shared mutation)", () => {
    const a = defaultSetup();
    a.instances[0].slots = 999;
    const b = defaultSetup();
    expect(b.instances[0].slots).not.toBe(999);
  });
});
