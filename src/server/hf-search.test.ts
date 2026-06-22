import { describe, it, expect, vi, afterEach } from "vitest";
import { searchRepos } from "./hf-search";
import { readCache, writeCache } from "./cache";

vi.mock("./cache", () => ({ readCache: vi.fn(), writeCache: vi.fn(), cacheKey: (k: string) => k }));

const apiItems = [
  {
    id: "unsloth/gemma-4-26B-A4B-it-GGUF",
    downloads: 1471435,
    likes: 886,
    tags: ["gguf"],
    lastModified: "2026-06-09T14:49:06.000Z",
  },
  { id: "lmstudio-community/gemma-4-E4B-it-GGUF", downloads: 856995, likes: 47, tags: ["gguf"] },
];

function mockFetch(body: unknown, ok = true, status = 200) {
  const fn = vi.fn(
    async (_url: string, _init?: RequestInit) =>
      ({ ok, status, json: async () => body }) as unknown as Response,
  );
  vi.stubGlobal("fetch", fn);
  return fn;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  delete process.env.HF_TOKEN;
});

describe("searchRepos", () => {
  it("fetches, maps, and caches on a miss", async () => {
    vi.mocked(readCache).mockResolvedValue(null);
    const fn = mockFetch(apiItems);
    const results = await searchRepos({ query: "gemma", sort: "downloads", ggufOnly: true, limit: 20 });
    expect(results).toHaveLength(2);
    expect(results[0].id).toBe("unsloth/gemma-4-26B-A4B-it-GGUF");
    const url = String(fn.mock.calls[0][0]);
    expect(url).toContain("search=gemma");
    expect(url).toContain("filter=gguf");
    expect(url).toContain("sort=downloads");
    expect(url).toContain("direction=-1");
    expect(writeCache).toHaveBeenCalledOnce();
  });

  it("omits filter=gguf when ggufOnly is false", async () => {
    vi.mocked(readCache).mockResolvedValue(null);
    const fn = mockFetch(apiItems);
    await searchRepos({ query: "gemma", sort: "likes", ggufOnly: false, limit: 5 });
    expect(String(fn.mock.calls[0][0])).not.toContain("filter=gguf");
  });

  it("serves from cache without fetching", async () => {
    vi.mocked(readCache).mockResolvedValue([
      { id: "a/b", owner: "a", name: "b", downloads: 0, likes: 0, gguf: true, pipelineTag: null, lastModified: null, gated: false },
    ]);
    const fn = mockFetch(apiItems);
    const results = await searchRepos({ query: "x", sort: "downloads", ggufOnly: true, limit: 20 });
    expect(results[0].id).toBe("a/b");
    expect(fn).not.toHaveBeenCalled();
  });

  it("sends an auth header only when HF_TOKEN is set", async () => {
    process.env.HF_TOKEN = "secret";
    vi.mocked(readCache).mockResolvedValue(null);
    const fn = mockFetch(apiItems);
    await searchRepos({ query: "x", sort: "downloads", ggufOnly: true, limit: 20 });
    const init = fn.mock.calls[0][1] as RequestInit;
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer secret");
  });

  it("throws HfError on a non-OK response", async () => {
    vi.mocked(readCache).mockResolvedValue(null);
    mockFetch({}, false, 502);
    await expect(
      searchRepos({ query: "x", sort: "downloads", ggufOnly: true, limit: 20 }),
    ).rejects.toMatchObject({ status: 502 });
  });

  it("never requests a weight (.gguf) or resolve URL", async () => {
    vi.mocked(readCache).mockResolvedValue(null);
    const fn = mockFetch(apiItems);
    await searchRepos({ query: "x", sort: "downloads", ggufOnly: true, limit: 20 });
    for (const call of fn.mock.calls) {
      const url = String(call[0]);
      expect(url.includes("resolve")).toBe(false);
      expect(url.endsWith(".gguf")).toBe(false);
    }
  });
});
