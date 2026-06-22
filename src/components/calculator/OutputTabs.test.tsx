import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { OutputTabs } from "./OutputTabs";
import { builtinCatalogue, computeSetup, generateForBackend } from "@/lib/core";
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

describe("OutputTabs", () => {
  it("shows Breakdown by default and switches to Commands", async () => {
    const rows = computeSetup(setup, builtinCatalogue).rows;
    const command = generateForBackend(setup, builtinCatalogue);
    render(<OutputTabs rows={rows} command={command} />);
    expect(screen.getByText("KV+compute*")).toBeVisible();
    await userEvent.click(screen.getByRole("tab", { name: /commands/i }));
    expect(screen.getByText(/llama-server/)).toBeVisible();
  });
});
