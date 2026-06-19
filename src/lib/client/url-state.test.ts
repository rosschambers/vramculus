import { describe, it, expect } from "vitest";
import { encodeSetup, decodeSetup } from "./url-state";
import { defaultSetup } from "@/lib/core";

describe("url-state", () => {
  it("round-trips a setup exactly", () => {
    const setup = defaultSetup();
    setup.budgetMiB = 64000;
    const encoded = encodeSetup(setup);
    const result = decodeSetup(encoded);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.setup).toEqual(setup);
  });

  it("produces a URL-safe string (no +, /, or =)", () => {
    const encoded = encodeSetup(defaultSetup());
    expect(encoded).not.toMatch(/[+/=]/);
  });

  it("returns an error for an invalid hash", () => {
    const result = decodeSetup("not-valid-base64!!!");
    expect(result.ok).toBe(false);
  });

  it("returns an error for valid base64 that is not a Setup", () => {
    const encoded = encodeSetup({ junk: true } as never);
    const result = decodeSetup(encoded);
    expect(result.ok).toBe(false);
  });
});
