import { describe, it, expect } from "vitest";
import { mapSearchResults, type HfSearchRaw } from "./hf-search";
import { hfSearchResultSchema, hfSearchParamsSchema } from "./schema";

const raw: HfSearchRaw[] = [
  {
    id: "unsloth/gemma-4-26B-A4B-it-GGUF",
    author: "unsloth",
    downloads: 1471435,
    likes: 886,
    tags: ["gguf", "gemma4", "image-text-to-text"],
    pipeline_tag: "image-text-to-text",
    lastModified: "2026-06-09T14:49:06.000Z",
    gated: false,
  },
  {
    id: "lmstudio-community/gemma-4-E4B-it-GGUF",
    downloads: 856995,
    likes: 47,
    tags: ["gguf"],
    lastModified: "2026-04-13T14:56:29.000Z",
    gated: false,
  },
  { id: "no-slash-here", tags: ["gguf"] },
  { downloads: 5 },
];

describe("mapSearchResults", () => {
  it("maps id into owner/name and carries listing fields", () => {
    const results = mapSearchResults(raw);
    expect(results).toHaveLength(2);
    expect(results[0]).toEqual({
      id: "unsloth/gemma-4-26B-A4B-it-GGUF",
      owner: "unsloth",
      name: "gemma-4-26B-A4B-it-GGUF",
      downloads: 1471435,
      likes: 886,
      gguf: true,
      pipelineTag: "image-text-to-text",
      lastModified: "2026-06-09T14:49:06.000Z",
      gated: false,
    });
  });

  it("defaults a missing pipeline_tag to null", () => {
    const results = mapSearchResults(raw);
    expect(results[1].pipelineTag).toBeNull();
  });

  it("coerces missing counts/tags and produces schema-valid results", () => {
    const results = mapSearchResults([{ id: "a/b" }]);
    expect(results[0]).toMatchObject({ downloads: 0, likes: 0, gguf: false, gated: false });
    for (const r of results) expect(hfSearchResultSchema.safeParse(r).success).toBe(true);
  });
});

describe("hfSearchParamsSchema", () => {
  it("parses raw URL strings with defaults", () => {
    const parsed = hfSearchParamsSchema.parse({ query: "  gemma  ", limit: "5", ggufOnly: "false" });
    expect(parsed).toEqual({ query: "gemma", sort: "downloads", ggufOnly: false, limit: 5 });
  });

  it("rejects an empty query", () => {
    expect(hfSearchParamsSchema.safeParse({ query: "" }).success).toBe(false);
  });

  it("falls back to safe defaults on bad sort/limit", () => {
    const parsed = hfSearchParamsSchema.parse({ query: "x", sort: "nope", limit: "999" });
    expect(parsed.sort).toBe("downloads");
    expect(parsed.limit).toBe(20);
  });
});
