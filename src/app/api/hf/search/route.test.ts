import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/server/hf-search", () => ({ searchRepos: vi.fn() }));

import { GET } from "./route";
import { searchRepos } from "@/server/hf-search";
import { HfError } from "@/server/hf";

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

function req(qs: string): Request {
  return new Request(`http://localhost/api/hf/search${qs}`);
}

beforeEach(() => vi.clearAllMocks());

describe("GET /api/hf/search", () => {
  it("returns results for a valid query", async () => {
    vi.mocked(searchRepos).mockImplementation(async () => results);
    const res = await GET(req("?query=gemma"));
    expect(res.status).toBe(200);
    expect((await res.json()).results[0].id).toBe("unsloth/gemma-4-26B-A4B-it-GGUF");
  });

  it("400s an empty query and never searches", async () => {
    vi.mocked(searchRepos).mockImplementation(async () => results);
    const res = await GET(req("?query="));
    expect(res.status).toBe(400);
    expect(searchRepos).not.toHaveBeenCalled();
  });

  it("maps HfError status (429)", async () => {
    vi.mocked(searchRepos).mockImplementation(async () => {
      throw new HfError("Rate limited by Hugging Face.", 429);
    });
    const res = await GET(req("?query=gemma"));
    expect(res.status).toBe(429);
  });

  it("500s an unexpected error without leaking", async () => {
    vi.mocked(searchRepos).mockImplementation(async () => {
      throw new Error("boom");
    });
    const res = await GET(req("?query=gemma"));
    expect(res.status).toBe(500);
    expect((await res.json()).error).not.toContain("boom");
  });
});
