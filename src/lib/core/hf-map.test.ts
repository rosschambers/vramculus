import { describe, it, expect } from "vitest";
import { mapTreeToEntry } from "./hf-map";
import { modelEntrySchema } from "./schema";
import type { HfTreeFile } from "./hf-map";

// Trimmed from the verified bartowski/google_gemma-3-4b-it-GGUF tree response.
const tree: HfTreeFile[] = [
  { type: "file", size: 3448, path: ".gitattributes" },
  { type: "file", size: 14310, path: "README.md" },
  { type: "file", size: 2489758112, path: "google_gemma-3-4b-it-Q4_K_M.gguf" },
  { type: "file", size: 4130226592, path: "google_gemma-3-4b-it-Q8_0.gguf" },
  { type: "file", size: 1537868192, path: "google_gemma-3-4b-it-IQ2_M.gguf" },
  { type: "file", size: 3419868, path: "google_gemma-3-4b-it.imatrix" },
  { type: "file", size: 851251104, path: "mmproj-google_gemma-3-4b-it-f16.gguf" },
  { type: "file", size: 1679290272, path: "mmproj-google_gemma-3-4b-it-f32.gguf" },
];

const repo = "bartowski/google_gemma-3-4b-it-GGUF";

describe("mapTreeToEntry", () => {
  it("maps quant sizes and excludes mmproj/imatrix/docs", () => {
    const entry = mapTreeToEntry(repo, tree, { model_type: "gemma3" });
    expect(entry.quants["Q4_K_M"]).toBe(2374.4);
    expect(entry.quants["Q8_0"]).toBe(3938.9);
    expect(entry.quants["IQ2_M"]).toBe(1466.6);
    expect(Object.keys(entry.quants)).toHaveLength(3);
  });

  it("derives the mmproj size (prefers f16) and sets vision", () => {
    const entry = mapTreeToEntry(repo, tree, { model_type: "gemma3" });
    expect(entry.mmproj).toBe(811.8);
    expect(entry.vision).toBe(true);
  });

  it("derives a stable id and marks the source as hf", () => {
    const entry = mapTreeToEntry(repo, tree, { model_type: "gemma3" });
    expect(entry.id).toBe("google-gemma-3-4b-it-gguf");
    expect(entry.source).toBe("hf");
  });

  it("derives arch from config (gemma -> swa)", () => {
    const entry = mapTreeToEntry(repo, tree, { model_type: "gemma3" });
    expect(entry.arch).toBe("swa");
    expect(entry.archInferred).toBeUndefined();
  });

  it("derives arch=moe when experts are present", () => {
    const entry = mapTreeToEntry(repo, tree, { num_local_experts: 8 });
    expect(entry.arch).toBe("moe");
  });

  it("defaults to dense and flags inference when config is missing", () => {
    const entry = mapTreeToEntry(repo, tree);
    expect(entry.arch).toBe("dense");
    expect(entry.archInferred).toBe(true);
  });

  it("produces a schema-valid ModelEntry", () => {
    const entry = mapTreeToEntry(repo, tree, { model_type: "gemma3" });
    expect(modelEntrySchema.safeParse(entry).success).toBe(true);
  });
});
