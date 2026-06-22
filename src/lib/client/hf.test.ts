import { describe, it, expect, vi, afterEach } from "vitest";
import { searchModels } from "./hf";

const results = [
  {
    id: "unsloth/gemma-4-26B-A4B-it-GGUF",
    owner: "unsloth",
    name: "gemma-4-26B-A4B-it-GGUF",
    downloads: 1471435,
    likes: 886,
    gguf: true,
    pipelineTag: "image-text-to-text",
    lastModified: "2026-06-09T14:49:06.000Z",
    gated: false,
  },
];

afterEach(() => vi.unstubAllGlobals());

describe("searchModels", () => {
  it("returns validated results and encodes the query", async () => {
    const fn = vi.fn(
      async (_url: string) => ({ ok: true, json: async () => ({ results }) }) as unknown as Response,
    );
    vi.stubGlobal("fetch", fn);
    const res = await searchModels("gemma 4", { sort: "likes", ggufOnly: false, limit: 5 });
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.results[0].id).toBe("unsloth/gemma-4-26B-A4B-it-GGUF");
    const url = String(fn.mock.calls[0][0]);
    expect(url).toContain("query=gemma+4");
    expect(url).toContain("sort=likes");
    expect(url).toContain("ggufOnly=false");
    expect(url).toContain("limit=5");
  });

  it("returns an error on a non-OK response", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: false, json: async () => ({ error: "Rate limited by Hugging Face." }) }) as unknown as Response),
    );
    const res = await searchModels("gemma");
    expect(res).toEqual({ ok: false, error: "Rate limited by Hugging Face." });
  });

  it("falls back when the backend is unreachable", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => {
      throw new Error("offline");
    }));
    const res = await searchModels("gemma");
    expect(res).toEqual({ ok: false, error: "Could not reach the backend." });
  });
});
