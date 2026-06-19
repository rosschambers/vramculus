import { describe, it, expect, vi, afterEach } from "vitest";
import { fetchRepoEntry, HfError } from "./hf";

const tree = [
  { type: "file", size: 2489758112, path: "google_gemma-3-4b-it-Q4_K_M.gguf" },
  { type: "file", size: 851251104, path: "mmproj-google_gemma-3-4b-it-f16.gguf" },
];

type Handler = (url: string) => { status: number; ok: boolean; body: unknown };

function mockFetch(handler: Handler) {
  const fn = vi.fn(async (url: string) => {
    const { status, ok, body } = handler(url);
    return { status, ok, json: async () => body } as unknown as Response;
  });
  vi.stubGlobal("fetch", fn);
  return fn;
}

afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.HF_TOKEN;
});

describe("fetchRepoEntry", () => {
  it("maps a valid repo's tree and config", async () => {
    mockFetch((url) =>
      url.includes("/tree/")
        ? { status: 200, ok: true, body: tree }
        : { status: 200, ok: true, body: { model_type: "gemma3" } },
    );
    const entry = await fetchRepoEntry("bartowski/google_gemma-3-4b-it-GGUF");
    expect(entry.quants["Q4_K_M"]).toBe(2374.4);
    expect(entry.arch).toBe("swa");
    expect(entry.source).toBe("hf");
  });

  it("rejects a malformed repo before any fetch", async () => {
    const fn = mockFetch(() => ({ status: 200, ok: true, body: tree }));
    await expect(fetchRepoEntry("not-a-repo")).rejects.toBeInstanceOf(HfError);
    expect(fn).not.toHaveBeenCalled();
  });

  it("throws HfError(404) when the repo is missing", async () => {
    mockFetch(() => ({ status: 404, ok: false, body: {} }));
    await expect(fetchRepoEntry("owner/missing")).rejects.toMatchObject({ status: 404 });
  });

  it("tolerates a missing config (arch inferred)", async () => {
    mockFetch((url) =>
      url.includes("/tree/")
        ? { status: 200, ok: true, body: tree }
        : { status: 404, ok: false, body: {} },
    );
    const entry = await fetchRepoEntry("owner/name");
    expect(entry.archInferred).toBe(true);
  });

  it("sends an auth header only when HF_TOKEN is set", async () => {
    process.env.HF_TOKEN = "secret";
    const fn = vi.fn(
      async (_url: string, _init?: RequestInit) =>
        ({ status: 200, ok: true, json: async () => tree }) as unknown as Response,
    );
    vi.stubGlobal("fetch", fn);
    await fetchRepoEntry("owner/name");
    const init = fn.mock.calls[0][1] as RequestInit;
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer secret");
  });

  it("never requests a weight (.gguf) file", async () => {
    const fn = mockFetch((url) =>
      url.includes("/tree/")
        ? { status: 200, ok: true, body: tree }
        : { status: 200, ok: true, body: {} },
    );
    await fetchRepoEntry("owner/name");
    for (const call of fn.mock.calls) {
      const url = String(call[0]);
      expect(url.includes("resolve") && url.endsWith(".gguf")).toBe(false);
    }
  });
});
