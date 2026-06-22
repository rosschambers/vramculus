import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SpeedEstimate } from "./SpeedEstimate";
import { builtinCatalogue, getModel } from "@/lib/core";

const moe = getModel(builtinCatalogue, "gemma-4-26b-a4b")!;
const dense = getModel(builtinCatalogue, "qwen3.6-27b")!;

describe("SpeedEstimate", () => {
  it("renders an approximate tok/s with the ≈ marker and a tooltip", async () => {
    render(<SpeedEstimate model={moe} quant="Q4_K_XL" tier="unified-apu" />);
    const el = screen.getByText(/tok\/s/);
    expect(el.textContent).toContain("≈");
    expect(el.textContent).toContain("86");
    await userEvent.hover(el);
    expect((await screen.findAllByText(/not a benchmark/i)).length).toBeGreaterThan(0);
  });

  it("shows a much lower number for a dense model than an MoE at the same tier", () => {
    const { rerender } = render(<SpeedEstimate model={moe} quant="Q4_K_XL" tier="unified-apu" />);
    expect(screen.getByText(/tok\/s/).textContent).toContain("86");
    rerender(<SpeedEstimate model={dense} quant="Q8_0" tier="unified-apu" />);
    expect(screen.getByText(/tok\/s/).textContent).toContain("6.7");
  });
});
