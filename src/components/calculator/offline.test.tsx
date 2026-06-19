import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import Home from "@/app/page";

beforeEach(() => {
  // Backend unreachable: every fetch rejects.
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.reject(new Error("offline"))),
  );
});

describe("offline mode (R9)", () => {
  it("renders and computes the budget with no backend", () => {
    render(<Home />);
    // The calculator still produces a verdict from lib/core.
    expect(screen.getByText(/used of/)).toBeInTheDocument();
    // The default frame preset shows the llama-server command.
    expect(screen.getByText(/llama-server commands/i)).toBeInTheDocument();
  });
});
