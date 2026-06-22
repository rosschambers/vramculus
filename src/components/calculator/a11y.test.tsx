import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import { BudgetBar } from "./BudgetBar";
import { builtinCatalogue, computeSetup } from "@/lib/core";
import type { Setup } from "@/lib/core";

const setup: Setup = {
  version: 1,
  budgetMiB: 32000,
  instances: [
    {
      name: "a",
      modelId: "gemma-4-26b-a4b",
      quant: "Q4_K_XL",
      slots: 1,
      ctxPerSlot: 8192,
      kvType: "q4_0",
      vision: false,
      promptCache: true,
      thinking: false,
      enabled: true,
    },
  ],
};

describe("accessibility", () => {
  it("budget bar segments opt out of motion under reduced-motion", () => {
    const r = computeSetup(setup, builtinCatalogue);
    const { container } = render(
      <BudgetBar rows={r.rows} budgetMiB={setup.budgetMiB} usedMiB={r.usedMiB} />,
    );
    expect(container.querySelector(".motion-reduce\\:transition-none")).not.toBeNull();
  });
});
