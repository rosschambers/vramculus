import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { Toolbar } from "./Toolbar";

describe("Toolbar", () => {
  it("groups the global controls", () => {
    render(<Toolbar />);
    expect(screen.getByLabelText(/memory budget/i)).toBeInTheDocument();
    expect(screen.getByText("Current frame")).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: /hardware tier/i })).toBeInTheDocument();
  });
});
