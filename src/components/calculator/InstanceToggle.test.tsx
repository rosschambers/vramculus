import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { InstanceToggle } from "./InstanceToggle";

describe("InstanceToggle", () => {
  it("toggles via the label and respects disabled", async () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <InstanceToggle id="t1" label="thinking" checked={false} onChange={onChange} />,
    );
    await userEvent.click(screen.getByText("thinking"));
    expect(onChange).toHaveBeenCalledExactlyOnceWith(true);

    onChange.mockClear();
    rerender(<InstanceToggle id="t1" label="vision" checked={false} disabled onChange={onChange} />);
    await userEvent.click(screen.getByText("vision"));
    expect(onChange).not.toHaveBeenCalled();
  });
});
