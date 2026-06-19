import { describe, it, expect } from "vitest";
import { parseQuantLabel, isMmproj, bytesToMiB } from "./hf-parse";

describe("parseQuantLabel", () => {
  it("extracts the quant label from a GGUF filename", () => {
    expect(parseQuantLabel("google_gemma-3-4b-it-Q4_K_M.gguf")).toBe("Q4_K_M");
    expect(parseQuantLabel("google_gemma-3-4b-it-Q8_0.gguf")).toBe("Q8_0");
    expect(parseQuantLabel("google_gemma-3-4b-it-IQ2_M.gguf")).toBe("IQ2_M");
    expect(parseQuantLabel("google_gemma-3-4b-it-bf16.gguf")).toBe("bf16");
  });

  it("returns null for non-quant files", () => {
    expect(parseQuantLabel("mmproj-google_gemma-3-4b-it-f16.gguf")).toBeNull();
    expect(parseQuantLabel("google_gemma-3-4b-it.imatrix")).toBeNull();
    expect(parseQuantLabel("README.md")).toBeNull();
    expect(parseQuantLabel(".gitattributes")).toBeNull();
  });
});

describe("isMmproj", () => {
  it("detects mmproj projector files", () => {
    expect(isMmproj("mmproj-google_gemma-3-4b-it-f16.gguf")).toBe(true);
    expect(isMmproj("google_gemma-3-4b-it-Q4_K_M.gguf")).toBe(false);
    expect(isMmproj("mmproj-notes.txt")).toBe(false);
  });
});

describe("bytesToMiB", () => {
  it("converts bytes to MiB rounded to one decimal", () => {
    expect(bytesToMiB(2489758112)).toBe(2374.4);
    expect(bytesToMiB(4130226592)).toBe(3938.9);
    expect(bytesToMiB(851251104)).toBe(811.8);
  });
});
