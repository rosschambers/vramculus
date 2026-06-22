import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

describe("shadcn ui primitives", () => {
  it("render with accessible roles", () => {
    render(
      <>
        <Button>Go</Button>
        <Switch aria-label="toggle" />
        <ToggleGroup type="single" value="a" aria-label="kv">
          <ToggleGroupItem value="a">A</ToggleGroupItem>
        </ToggleGroup>
      </>,
    );
    expect(screen.getByRole("button", { name: "Go" })).toBeInTheDocument();
    expect(screen.getByRole("switch", { name: "toggle" })).toBeInTheDocument();
  });
});
