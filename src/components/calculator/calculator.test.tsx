import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { BudgetBar } from "./BudgetBar";
import { Breakdown } from "./Breakdown";
import { WarningList } from "./WarningList";
import { Summary } from "./Summary";
import { builtinCatalogue, computeSetup, warnings } from "@/lib/core";
import type { Setup } from "@/lib/core";

const overSetup: Setup = {
  version: 1,
  budgetMiB: 24000,
  instances: [
    {
      name: "agentic",
      modelId: "gemma-4-26b-a4b",
      quant: "Q4_K_XL",
      slots: 8,
      ctxPerSlot: 262144,
      kvType: "q4_0",
      vision: true,
      promptCache: false,
      thinking: true,
      enabled: true,
    },
  ],
};

describe("calculator components", () => {
  it("BudgetBar labels used/budget from core output", () => {
    const result = computeSetup(overSetup, builtinCatalogue);
    render(<BudgetBar rows={result.rows} budgetMiB={overSetup.budgetMiB} usedMiB={result.usedMiB} />);
    // 28301.49 MiB ≈ 27.6 GB used of 23.4 GB budget
    expect(screen.getByRole("img").getAttribute("aria-label")).toContain("27.6 GB used of 23.4 GB");
  });

  it("Summary shows OVER when over budget", () => {
    const result = computeSetup(overSetup, builtinCatalogue);
    render(
      <Summary
        usedMiB={result.usedMiB}
        freeMiB={result.freeMiB}
        budgetMiB={overSetup.budgetMiB}
        overBudget={result.overBudget}
      />,
    );
    expect(screen.getByText(/OVER by/)).toBeInTheDocument();
  });

  it("Breakdown renders the estimate marker and core totals", () => {
    const result = computeSetup(overSetup, builtinCatalogue);
    render(<Breakdown rows={result.rows} />);
    expect(screen.getByText("KV+compute*")).toBeInTheDocument();
    // total 27.6 GB appears
    expect(screen.getAllByText("27.6").length).toBeGreaterThan(0);
  });

  it("WarningList renders core warnings", () => {
    const list = warnings(overSetup, builtinCatalogue);
    render(<WarningList warnings={list} />);
    expect(screen.getByText(/will fail to load/)).toBeInTheDocument();
  });

  it("WarningList renders nothing when empty", () => {
    const { container } = render(<WarningList warnings={[]} />);
    expect(container.firstChild).toBeNull();
  });
});
