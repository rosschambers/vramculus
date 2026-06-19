import { describe, it, expect, vi, beforeEach } from "vitest";
import { GET } from "./route";
import { fetchRepoEntry, HfError } from "@/server/hf";
import { readCache, writeCache } from "@/server/cache";
import type { ModelEntry } from "@/lib/core";

vi.mock("@/server/hf", async () => {
  const actual = await vi.importActual<typeof import("@/server/hf")>("@/server/hf");
  return { ...actual, fetchRepoEntry: vi.fn() };
});
vi.mock("@/server/cache", () => ({
  readCache: vi.fn(),
  writeCache: vi.fn(),
}));

const entry: ModelEntry = {
  id: "x",
  displayName: "X",
  quants: { Q4_K_M: 100 },
  mmproj: 0,
  vision: false,
  arch: "dense",
  kvRate: 0.025,
  base: 2000,
  params: 0,
  activeParams: 0,
  source: "hf",
};

function req(repo: string | null): Request {
  const url = repo === null ? "http://localhost/api/hf/import" : `http://localhost/api/hf/import?repo=${repo}`;
  return new Request(url);
}

beforeEach(() => {
  vi.mocked(readCache).mockReset();
  vi.mocked(writeCache).mockReset();
  vi.mocked(fetchRepoEntry).mockReset();
});

describe("GET /api/hf/import", () => {
  it("fetches and caches on a cache miss", async () => {
    vi.mocked(readCache).mockResolvedValue(null);
    vi.mocked(fetchRepoEntry).mockResolvedValue(entry);
    const res = await GET(req("owner/name"));
    expect(res.status).toBe(200);
    expect((await res.json()).entry.id).toBe("x");
    expect(writeCache).toHaveBeenCalledOnce();
  });

  it("serves from cache without fetching", async () => {
    vi.mocked(readCache).mockResolvedValue(entry);
    const res = await GET(req("owner/name"));
    const body = await res.json();
    expect(body.cached).toBe(true);
    expect(fetchRepoEntry).not.toHaveBeenCalled();
  });

  it("400s a missing repo", async () => {
    const res = await GET(req(null));
    expect(res.status).toBe(400);
  });

  it("maps HfError status (404)", async () => {
    vi.mocked(readCache).mockResolvedValue(null);
    vi.mocked(fetchRepoEntry).mockRejectedValue(new HfError("Repo not found.", 404));
    const res = await GET(req("owner/missing"));
    expect(res.status).toBe(404);
  });
});
