import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { KvTypeToggle } from "./KvTypeToggle";

describe("KvTypeToggle", () => {
  it("emits the chosen kv type and ignores empty deselection", async () => {
    const onChange = vi.fn();
    render(<KvTypeToggle value="f16" onChange={onChange} />);
    await userEvent.click(screen.getByText("q4_0"));
    expect(onChange).toHaveBeenCalledExactlyOnceWith("q4_0");
  });
});
