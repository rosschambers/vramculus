import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SlotsSlider } from "./SlotsSlider";
import { ContextSlider } from "./ContextSlider";

describe("sliders", () => {
  it("SlotsSlider shows the value and emits on keyboard increment", async () => {
    const onChange = vi.fn();
    render(<SlotsSlider value={4} onChange={onChange} />);
    expect(screen.getByText("4")).toBeInTheDocument();
    await userEvent.tab();
    await userEvent.keyboard("{ArrowRight}");
    expect(onChange).toHaveBeenCalledWith(5);
  });

  it("ContextSlider emits a token count and shows a human label", async () => {
    const onChange = vi.fn();
    render(<ContextSlider value={131072} onChange={onChange} />);
    expect(screen.getByText("128K")).toBeInTheDocument();
    await userEvent.tab();
    await userEvent.keyboard("{ArrowRight}");
    expect(onChange).toHaveBeenCalledWith(262144);
  });
});
