import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { InstanceCard } from "./InstanceCard";
import { builtinCatalogue, getModel } from "@/lib/core";
import type { InstanceConfig } from "@/lib/core";

const instance: InstanceConfig = {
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
};
const model = getModel(builtinCatalogue, "gemma-4-26b-a4b");

function setup(extra = {}) {
  const props = {
    instance,
    model,
    catalogue: builtinCatalogue,
    totalMiB: 28301.49,
    tier: "unified-apu" as const,
    onChange: vi.fn(),
    onRemove: vi.fn(),
    onDuplicate: vi.fn(),
    ...extra,
  };
  render(<InstanceCard {...props} />);
  return props;
}

describe("InstanceCard", () => {
  it("shows GB and tok/s in the header and collapses the body", async () => {
    setup();
    expect(screen.getByText(/27\.6 GB/)).toBeInTheDocument();
    expect(screen.getByText(/tok\/s/)).toBeInTheDocument();
    const trigger = screen.getByRole("button", { name: /toggle details/i });
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    await userEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });

  it("duplicates and removes via header actions", async () => {
    const props = setup();
    await userEvent.click(screen.getByRole("button", { name: /duplicate instance/i }));
    await userEvent.click(screen.getByRole("button", { name: /remove instance/i }));
    expect(props.onDuplicate).toHaveBeenCalledOnce();
    expect(props.onRemove).toHaveBeenCalledOnce();
  });
});
