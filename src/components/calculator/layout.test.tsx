import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { VerdictPanel } from "./VerdictPanel";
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

describe("VerdictPanel", () => {
  it("renders the verdict from core output", () => {
    const r = computeSetup(setup, builtinCatalogue);
    render(
      <VerdictPanel
        rows={r.rows}
        usedMiB={r.usedMiB}
        freeMiB={r.freeMiB}
        budgetMiB={setup.budgetMiB}
        overBudget={r.overBudget}
        warnings={[]}
      />,
    );
    expect(screen.getByText(/used of/)).toBeInTheDocument();
    expect(screen.getByRole("img")).toBeInTheDocument();
  });
});
