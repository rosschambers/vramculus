import { describe, it, expect } from "vitest";
import { CTX_OPTIONS, ctxIndex, ctxFromIndex, SLOTS_MIN, SLOTS_MAX } from "./controls";
import { formatTokensPerSecond } from "./format";

describe("control helpers", () => {
  it("maps context value to slider index and back", () => {
    expect(ctxIndex(8192)).toBe(2);
    expect(ctxFromIndex(2)).toBe(8192);
    expect(ctxIndex(262144)).toBe(CTX_OPTIONS.length - 1);
  });
  it("snaps an unlisted context to the nearest option", () => {
    expect(ctxFromIndex(ctxIndex(9000))).toBe(8192);
  });
  it("clamps the index", () => {
    expect(ctxFromIndex(-5)).toBe(CTX_OPTIONS[0]);
    expect(ctxFromIndex(999)).toBe(CTX_OPTIONS[CTX_OPTIONS.length - 1]);
  });
  it("exposes slot bounds", () => {
    expect([SLOTS_MIN, SLOTS_MAX]).toEqual([1, 16]);
  });
  it("formats tok/s like the prior inline helper", () => {
    expect(formatTokensPerSecond(85.7)).toBe("86");
    expect(formatTokensPerSecond(6.7)).toBe("6.7");
  });
});
