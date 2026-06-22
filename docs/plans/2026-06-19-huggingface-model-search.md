# Hugging Face Model Search & Browse Implementation Plan

> **For OpenCode:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Replace "paste an exact `owner/name`" with a real discovery experience — type a query, filter to GGUF-only, sort by downloads / likes / recently updated, see a result list, and import any result with one click that reuses the existing `/api/hf/import` flow (never duplicating import logic).

**Architecture:** This is the **discovery layer** that feeds the existing importer. A pure mapping (`src/lib/core/hf-search.ts`: Hugging Face search JSON → a lightweight `HfSearchResult[]`) and its zod schemas live in `lib/core` and are shared by API and UI. The fetch + short-TTL cache lives in `src/server/hf-search.ts`. A thin Route Handler (`src/app/api/hf/search/route.ts`) validates query parameters and returns results. The UI adds a `HfSearchDialog` with a debounced input, sort + GGUF-only controls, loading/empty/error states, and a per-result **Import** button that calls the existing `importRepo` and merges via `useCatalogue.addEntry`. A new `hfSearch` feature flag gates the UI; the calculator stays fully offline-safe. See [`../ARCHITECTURE.md` → Hugging Face Import](../ARCHITECTURE.md#hugging-face-import-r25) and the sibling plan [`2026-06-19-huggingface-import.md`](./2026-06-19-huggingface-import.md).

**Tech Stack:** Next.js 16 Route Handlers (Node), React 19 Client Components, zod 4, Vitest 4 + Testing Library, the global `fetch`. No new runtime dependencies (debounce is a ~10-line hook, not a library).

**Assumptions:**
- The HF import plan (`2026-06-19-huggingface-import.md`) has landed: `src/lib/core` exports `ModelEntry`/`modelEntrySchema`; `src/server/hf.ts` exports `HfError` and `fetchRepoEntry`; `src/server/cache.ts` exports `readCache`/`writeCache`/`cacheKey`; `src/lib/client/hf.ts` exports `importRepo`/`normalizeRepo`; `src/hooks/useCatalogue.ts` exposes `addEntry`; `src/hooks/useServerFeatures.ts` and `src/server/features.ts` define `ServerFeatures`; `GET /api/health` returns `{ ok, features }`.
- **Verified** against the live API: `GET https://huggingface.co/api/models?search=gemma&filter=gguf&sort=downloads&direction=-1&limit=5&full=false` returns a JSON **array** of objects shaped like:
  ```json
  {
    "id": "unsloth/gemma-4-26B-A4B-it-GGUF",
    "author": "unsloth",
    "gated": false,
    "private": false,
    "lastModified": "2026-06-09T14:49:06.000Z",
    "createdAt": "2026-04-01T14:42:29.000Z",
    "likes": 886,
    "downloads": 1471435,
    "tags": ["gguf", "gemma4", "unsloth", "image-text-to-text", "license:apache-2.0", "..."],
    "pipeline_tag": "image-text-to-text",
    "modelId": "unsloth/gemma-4-26B-A4B-it-GGUF"
  }
  ```
  `id` is `owner/name`. `pipeline_tag` may be **absent** (e.g. `lmstudio-community/gemma-4-E4B-it-GGUF` has no `pipeline_tag`). `tags` always contains `"gguf"` when `filter=gguf` is applied. `siblings` is present but we ignore it — listings only, never file trees here.
- `filter=gguf` restricts to GGUF-tagged repos; `sort` ∈ `{downloads, likes, lastModified}` with `direction=-1` (descending); `search=<q>` is free text. We expose `query` (no abbreviation) at our API edge and translate it to `search=` for HF.
- **Non-goal stands (hard scope rule):** search returns **listings only**. We never download, host, or proxy weights. "Import" on a result reuses the existing `/api/hf/import` route, which itself reads metadata only. No code path in this plan requests a `resolve/main/*.gguf` URL.
- `HF_TOKEN`, when set, raises rate limits — reuse the same optional-header pattern as `src/server/hf.ts`.
- Cache: search responses are volatile (new models daily), so a **short TTL** (default 5 minutes) via `src/server/cache.ts`, distinct from the 24h import cache.

---

## Reference data (from the verified search response)

Use these real rows as fixtures. Map raw HF item → `HfSearchResult`:

| HF `id` | owner | name | downloads | likes | pipeline_tag | gated |
| --- | --- | --- | --- | --- | --- | --- |
| `unsloth/gemma-4-26B-A4B-it-GGUF` | `unsloth` | `gemma-4-26B-A4B-it-GGUF` | 1471435 | 886 | `image-text-to-text` | false |
| `unsloth/gemma-4-E4B-it-GGUF` | `unsloth` | `gemma-4-E4B-it-GGUF` | 917225 | 510 | `image-text-to-text` | false |
| `lmstudio-community/gemma-4-E4B-it-GGUF` | `lmstudio-community` | `gemma-4-E4B-it-GGUF` | 856995 | 47 | _(absent → `null`)_ | false |

Mapping rules (pure):
- `id` must contain exactly one `/`; split into `owner` / `name`. Items without a valid `id` are dropped.
- `downloads` / `likes` coerce to a non-negative integer, defaulting to `0` when absent.
- `gguf = Array.isArray(tags) && tags.includes("gguf")`.
- `pipelineTag = item.pipeline_tag ?? null`.
- `lastModified = item.lastModified ?? null` (ISO string passed through; the UI formats it, never parses for math).
- `gated = item.gated === true`.

---

## Task 1: Pure search mapper + shared schemas (`lib/core`)

**Files:**
- Create: `src/lib/core/hf-search.ts`
- Modify: `src/lib/core/schema.ts` (add `hfSearchSortSchema`, `hfSearchResultSchema`, `hfSearchParamsSchema`)
- Modify: `src/lib/core/index.ts` (export `./hf-search`)
- Test: `src/lib/core/hf-search.test.ts`

**Acceptance Criteria:**
- [ ] `mapSearchResults(raw: HfSearchRaw[]): HfSearchResult[]` is a pure function — no `fetch`, no `react`/`next`/`node:*` imports.
- [ ] `HfSearchResult` has exactly: `{ id: string; owner: string; name: string; downloads: number; likes: number; gguf: boolean; pipelineTag: string | null; lastModified: string | null; gated: boolean }`.
- [ ] Given the three [reference rows](#reference-data-from-the-verified-search-response), produces `owner`/`name` splits, `downloads`/`likes` as given, `gguf === true`, and `pipelineTag === null` for the `lmstudio-community` row.
- [ ] Drops any item whose `id` is missing or does not contain exactly one `/`.
- [ ] Coerces missing `downloads`/`likes` to `0`; missing `tags` yields `gguf === false`; missing `gated` yields `false`.
- [ ] `hfSearchSortSchema` is `z.enum(["downloads", "likes", "lastModified"])`.
- [ ] `hfSearchResultSchema` validates a mapped result; `z.array(hfSearchResultSchema)` validates the list.
- [ ] `hfSearchParamsSchema` parses **both** typed input and raw URL-string input: `query` (trimmed, 1–100 chars, required), `sort` (defaults `"downloads"`, invalid → `"downloads"`), `ggufOnly` (accepts boolean or `"true"`/`"false"`, defaults `true`), `limit` (coerced int 1–50, invalid → `20`).

**Step 1: Write the failing test**

```ts
// src/lib/core/hf-search.test.ts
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
  { id: "no-slash-here", tags: ["gguf"] }, // invalid — dropped
  { downloads: 5 }, // no id — dropped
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
```

**Step 2: Run test to verify it fails**

Run: `npm test src/lib/core/hf-search.test.ts`
Expected: FAIL — `mapSearchResults` / schemas not defined.

**Step 3: Write the minimal implementation**

```ts
// src/lib/core/hf-search.ts
/** Pure mapping of the Hugging Face model-search API into lightweight listings. No I/O. */

/** Subset of a raw HF /api/models search item we read. */
export type HfSearchRaw = {
  id?: string;
  author?: string;
  downloads?: number;
  likes?: number;
  tags?: string[];
  pipeline_tag?: string;
  lastModified?: string;
  gated?: boolean;
};

export type HfSearchSort = "downloads" | "likes" | "lastModified";

export type HfSearchResult = {
  id: string; // owner/name
  owner: string;
  name: string;
  downloads: number;
  likes: number;
  gguf: boolean;
  pipelineTag: string | null;
  lastModified: string | null;
  gated: boolean;
};

function toResult(item: HfSearchRaw): HfSearchResult | null {
  const id = item.id ?? "";
  const slash = id.indexOf("/");
  if (slash <= 0 || id.indexOf("/", slash + 1) !== -1) return null;
  return {
    id,
    owner: id.slice(0, slash),
    name: id.slice(slash + 1),
    downloads: Number.isFinite(item.downloads) ? Math.max(0, Math.trunc(item.downloads as number)) : 0,
    likes: Number.isFinite(item.likes) ? Math.max(0, Math.trunc(item.likes as number)) : 0,
    gguf: Array.isArray(item.tags) && item.tags.includes("gguf"),
    pipelineTag: item.pipeline_tag ?? null,
    lastModified: item.lastModified ?? null,
    gated: item.gated === true,
  };
}

export function mapSearchResults(raw: HfSearchRaw[]): HfSearchResult[] {
  return raw.map(toResult).filter((r): r is HfSearchResult => r !== null);
}
```

```ts
// src/lib/core/schema.ts — append
export const hfSearchSortSchema = z.enum(["downloads", "likes", "lastModified"]);

export const hfSearchResultSchema = z.object({
  id: z.string().min(1),
  owner: z.string().min(1),
  name: z.string().min(1),
  downloads: z.number().int().min(0),
  likes: z.number().int().min(0),
  gguf: z.boolean(),
  pipelineTag: z.string().nullable(),
  lastModified: z.string().nullable(),
  gated: z.boolean(),
});

export const hfSearchParamsSchema = z.object({
  query: z.string().trim().min(1, "Enter a search query.").max(100),
  sort: hfSearchSortSchema.catch("downloads"),
  ggufOnly: z
    .union([z.boolean(), z.enum(["true", "false"])])
    .transform((value) => value === true || value === "true")
    .catch(true),
  limit: z.coerce.number().int().min(1).max(50).catch(20),
});
```

```ts
// src/lib/core/index.ts — add
export * from "./hf-search";
```

**Step 4: Run test to verify it passes**

Run: `npm test src/lib/core/hf-search.test.ts`
Expected: PASS.

**Step 5: Commit**

```bash
git add src/lib/core/hf-search.ts src/lib/core/hf-search.test.ts src/lib/core/schema.ts src/lib/core/index.ts
git commit -m "feat(core): map Hugging Face search results and validate search params"
```

---

## Task 2: Search service with short-TTL cache (`src/server`)

**Files:**
- Create: `src/server/hf-search.ts`
- Test: `src/server/hf-search.test.ts`

**Acceptance Criteria:**
- [ ] `searchRepos(params: { query: string; sort: HfSearchSort; ggufOnly: boolean; limit: number }): Promise<HfSearchResult[]>` builds the URL `https://huggingface.co/api/models` with `search=<query>`, `filter=gguf` (only when `ggufOnly`), `sort`, `direction=-1`, `limit`, `full=false`, fetches, and returns `mapSearchResults(json)`.
- [ ] Translates our `query` to HF's `search=`; `query` is URL-encoded.
- [ ] Sends `Authorization: Bearer $HF_TOKEN` only when `HF_TOKEN` is set (reuse the `src/server/hf.ts` header pattern).
- [ ] On cache hit (`readCache`, TTL `HF_SEARCH_TTL_MS`, default 5 min) returns cached results **without** fetching; on miss, fetches then `writeCache`.
- [ ] Cache key is derived from all params and sanitized via `cacheKey` (e.g. `hf-search-${sort}-${ggufOnly}-${limit}-${query}`).
- [ ] Non-OK HF response throws `HfError` (reuse the export from `src/server/hf.ts`) with status `502`; 429 throws `HfError("Rate limited by Hugging Face.", 429)`.
- [ ] **Never** requests a `resolve` or `.gguf` URL — assert across all fetch calls.
- [ ] Tests mock `global.fetch` and the cache module; no real network.

**Step 1: Write the failing test**

```ts
// src/server/hf-search.test.ts
import { describe, it, expect, vi, afterEach } from "vitest";
import { searchRepos } from "./hf-search";
import { readCache, writeCache } from "./cache";

vi.mock("./cache", () => ({ readCache: vi.fn(), writeCache: vi.fn(), cacheKey: (k: string) => k }));

const apiItems = [
  { id: "unsloth/gemma-4-26B-A4B-it-GGUF", downloads: 1471435, likes: 886, tags: ["gguf"], lastModified: "2026-06-09T14:49:06.000Z" },
  { id: "lmstudio-community/gemma-4-E4B-it-GGUF", downloads: 856995, likes: 47, tags: ["gguf"] },
];

function mockFetch(body: unknown, ok = true, status = 200) {
  const fn = vi.fn(async (_url: string, _init?: RequestInit) =>
    ({ ok, status, json: async () => body }) as unknown as Response);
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
    vi.mocked(readCache).mockResolvedValue([{ id: "a/b", owner: "a", name: "b", downloads: 0, likes: 0, gguf: true, pipelineTag: null, lastModified: null, gated: false }]);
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
    await expect(searchRepos({ query: "x", sort: "downloads", ggufOnly: true, limit: 20 })).rejects.toMatchObject({ status: 502 });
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
```

**Step 2: Run test to verify it fails**

Run: `npm test src/server/hf-search.test.ts`
Expected: FAIL — `searchRepos` not defined.

**Step 3: Write the minimal implementation**

```ts
// src/server/hf-search.ts
import { mapSearchResults } from "@/lib/core";
import type { HfSearchResult, HfSearchSort } from "@/lib/core";
import { HfError } from "./hf";
import { cacheKey, readCache, writeCache } from "./cache";

const HF_SEARCH_TTL_MS = Number(process.env.HF_SEARCH_TTL_MINUTES ?? 5) * 60_000;

export type SearchParams = {
  query: string;
  sort: HfSearchSort;
  ggufOnly: boolean;
  limit: number;
};

function hfFetch(url: string): Promise<Response> {
  const headers: Record<string, string> = {};
  const token = process.env.HF_TOKEN;
  if (token) headers.Authorization = `Bearer ${token}`;
  return fetch(url, { headers });
}

function buildUrl({ query, sort, ggufOnly, limit }: SearchParams): string {
  const params = new URLSearchParams({
    search: query,
    sort,
    direction: "-1",
    limit: String(limit),
    full: "false",
  });
  if (ggufOnly) params.set("filter", "gguf");
  return `https://huggingface.co/api/models?${params.toString()}`;
}

/** Search HF for GGUF model listings (read-only metadata; never weights). */
export async function searchRepos(params: SearchParams): Promise<HfSearchResult[]> {
  const key = cacheKey(`hf-search-${params.sort}-${params.ggufOnly}-${params.limit}-${params.query}`);
  const cached = await readCache<HfSearchResult[]>(key, HF_SEARCH_TTL_MS);
  if (cached) return cached;

  const response = await hfFetch(buildUrl(params));
  if (response.status === 429) throw new HfError("Rate limited by Hugging Face.", 429);
  if (!response.ok) throw new HfError("Hugging Face search failed.", 502);

  const results = mapSearchResults(await response.json());
  await writeCache(key, results);
  return results;
}
```

**Step 4: Run test to verify it passes**

Run: `npm test src/server/hf-search.test.ts`
Expected: PASS.

**Step 5: Commit**

```bash
git add src/server/hf-search.ts src/server/hf-search.test.ts
git commit -m "feat(server): Hugging Face search service with short-TTL cache"
```

---

## Task 3: Route handler `/api/hf/search`

**Files:**
- Create: `src/app/api/hf/search/route.ts`
- Test: `src/app/api/hf/search/route.test.ts`

**Acceptance Criteria:**
- [ ] `GET /api/hf/search?query=gemma&sort=downloads&ggufOnly=true&limit=20`: validates params with `hfSearchParamsSchema`, calls `searchRepos`, returns `200 { results }`.
- [ ] Missing/empty `query` → `400 { error, issues }`; `searchRepos` is not called.
- [ ] `HfError` maps to its `status` (429/502) with `{ error }`; unexpected errors → `500 { error }` with no stack leaked.
- [ ] Handler body is thin (< ~30 lines); all logic lives in `src/server`.
- [ ] Cache-hit behaviour is the service's concern (already tested in Task 2); the route is asserted via a mocked `searchRepos`.

**Step 1: Write the failing test**

```ts
// src/app/api/hf/search/route.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import { GET } from "./route";
import { searchRepos } from "@/server/hf-search";
import { HfError } from "@/server/hf";

vi.mock("@/server/hf-search", () => ({ searchRepos: vi.fn() }));

const results = [
  { id: "unsloth/gemma-4-26B-A4B-it-GGUF", owner: "unsloth", name: "gemma-4-26B-A4B-it-GGUF", downloads: 1471435, likes: 886, gguf: true, pipelineTag: "image-text-to-text", lastModified: "2026-06-09T14:49:06.000Z", gated: false },
];

function req(qs: string): Request {
  return new Request(`http://localhost/api/hf/search${qs}`);
}

beforeEach(() => vi.mocked(searchRepos).mockReset());

describe("GET /api/hf/search", () => {
  it("returns results for a valid query", async () => {
    vi.mocked(searchRepos).mockResolvedValue(results);
    const res = await GET(req("?query=gemma"));
    expect(res.status).toBe(200);
    expect((await res.json()).results[0].id).toBe("unsloth/gemma-4-26B-A4B-it-GGUF");
  });

  it("400s an empty query and never searches", async () => {
    const res = await GET(req("?query="));
    expect(res.status).toBe(400);
    expect(searchRepos).not.toHaveBeenCalled();
  });

  it("maps HfError status (429)", async () => {
    vi.mocked(searchRepos).mockRejectedValue(new HfError("Rate limited by Hugging Face.", 429));
    const res = await GET(req("?query=gemma"));
    expect(res.status).toBe(429);
  });

  it("500s an unexpected error without leaking", async () => {
    vi.mocked(searchRepos).mockRejectedValue(new Error("boom"));
    const res = await GET(req("?query=gemma"));
    expect(res.status).toBe(500);
    expect((await res.json()).error).not.toContain("boom");
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npm test src/app/api/hf/search/route.test.ts`
Expected: FAIL — route not defined.

**Step 3: Write the minimal implementation**

```ts
// src/app/api/hf/search/route.ts
import { hfSearchParamsSchema } from "@/lib/core";
import { searchRepos } from "@/server/hf-search";
import { HfError } from "@/server/hf";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const parsed = hfSearchParamsSchema.safeParse({
    query: params.get("query") ?? "",
    sort: params.get("sort") ?? undefined,
    ggufOnly: params.get("ggufOnly") ?? undefined,
    limit: params.get("limit") ?? undefined,
  });
  if (!parsed.success) {
    return Response.json({ error: "Invalid search request.", issues: parsed.error.issues }, { status: 400 });
  }

  try {
    const results = await searchRepos(parsed.data);
    return Response.json({ results });
  } catch (error) {
    if (error instanceof HfError) {
      return Response.json({ error: error.message }, { status: error.status });
    }
    return Response.json({ error: "Search failed." }, { status: 500 });
  }
}
```

> Note: passing `undefined` for absent params lets the schema's `.catch()`/defaults apply, while a present-but-empty `query` still fails the `min(1)` check.

**Step 4: Run test to verify it passes**

Run: `npm test src/app/api/hf/search/route.test.ts`
Expected: PASS.

**Step 5: Commit**

```bash
git add src/app/api/hf/search/route.ts src/app/api/hf/search/route.test.ts
git commit -m "feat(api): /api/hf/search route with zod-validated params"
```

---

## Task 4: Advertise the `hfSearch` feature flag

**Files:**
- Modify: `src/server/features.ts` (add `hfSearch: boolean`, return `true`)
- Modify: `src/app/api/health/route.test.ts` (expect the new flag)
- Modify: `src/hooks/useServerFeatures.ts` (add `hfSearch` to `ServerFeatures` and `ALL_OFF`)

**Acceptance Criteria:**
- [ ] `ServerFeatures` in **both** `src/server/features.ts` and `src/hooks/useServerFeatures.ts` includes `hfSearch: boolean`.
- [ ] `serverFeatures()` returns `hfSearch: true`.
- [ ] `ALL_OFF` includes `hfSearch: false` (calculator stays offline-safe by default).
- [ ] `GET /api/health` now returns `features.hfSearch: true`; the health test is updated and passes.

**Step 1: Update the health test (expect failure first)**

```ts
// src/app/api/health/route.test.ts — update the expected object
expect(body.features).toEqual({
  hfImport: true,
  hfSearch: true,
  tokenEstimate: true,
  llamaBridge: false,
});
```

**Step 2: Run to verify it fails**

Run: `npm test src/app/api/health/route.test.ts`
Expected: FAIL — `hfSearch` missing from the returned features.

**Step 3: Implement**

```ts
// src/server/features.ts
export type ServerFeatures = {
  hfImport: boolean;
  hfSearch: boolean;
  tokenEstimate: boolean;
  llamaBridge: boolean;
};

export function serverFeatures(): ServerFeatures {
  return { hfImport: true, hfSearch: true, tokenEstimate: true, llamaBridge: false };
}
```

```ts
// src/hooks/useServerFeatures.ts
export type ServerFeatures = {
  hfImport: boolean;
  hfSearch: boolean;
  tokenEstimate: boolean;
  llamaBridge: boolean;
};

const ALL_OFF: ServerFeatures = {
  hfImport: false,
  hfSearch: false,
  tokenEstimate: false,
  llamaBridge: false,
};
```

**Step 4: Run to verify it passes**

Run: `npm test src/app/api/health/route.test.ts`
Expected: PASS.

**Step 5: Commit**

```bash
git add src/server/features.ts src/app/api/health/route.test.ts src/hooks/useServerFeatures.ts
git commit -m "feat: advertise hfSearch feature in health and server features"
```

---

## Task 5: Client search wrapper (`lib/client`)

**Files:**
- Modify: `src/lib/client/hf.ts` (add `searchModels`)
- Test: `src/lib/client/hf.test.ts` (create if absent; otherwise add a `describe`)

**Acceptance Criteria:**
- [ ] `searchModels(query: string, options?: { sort?: HfSearchSort; ggufOnly?: boolean; limit?: number }): Promise<SearchResponse>` where `SearchResponse = { ok: true; results: HfSearchResult[] } | { ok: false; error: string }`.
- [ ] Builds `GET /api/hf/search` with URL-encoded `query`, `sort` (default `"downloads"`), `ggufOnly` (default `true`), `limit` (default `20`).
- [ ] Validates the response `results` with `z.array(hfSearchResultSchema)`; on parse failure returns `{ ok: false, error: "Unexpected response from server." }`.
- [ ] On non-OK response returns `{ ok: false, error: body.error ?? "Search failed." }`.
- [ ] On a thrown/network error returns `{ ok: false, error: "Could not reach the backend." }` (mirrors `importRepo`).
- [ ] Does **not** duplicate import logic — `importRepo` is reused unchanged for the per-result import.

**Step 1: Write the failing test**

```ts
// src/lib/client/hf.test.ts
import { describe, it, expect, vi, afterEach } from "vitest";
import { searchModels } from "./hf";

const results = [
  { id: "unsloth/gemma-4-26B-A4B-it-GGUF", owner: "unsloth", name: "gemma-4-26B-A4B-it-GGUF", downloads: 1471435, likes: 886, gguf: true, pipelineTag: "image-text-to-text", lastModified: "2026-06-09T14:49:06.000Z", gated: false },
];

afterEach(() => vi.unstubAllGlobals());

describe("searchModels", () => {
  it("returns validated results and encodes the query", async () => {
    const fn = vi.fn(async () => ({ ok: true, json: async () => ({ results }) }) as unknown as Response);
    vi.stubGlobal("fetch", fn);
    const res = await searchModels("gemma 4", { sort: "likes", ggufOnly: false, limit: 5 });
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.results[0].id).toBe("unsloth/gemma-4-26B-A4B-it-GGUF");
    const url = String(fn.mock.calls[0][0]);
    expect(url).toContain("query=gemma%204");
    expect(url).toContain("sort=likes");
    expect(url).toContain("ggufOnly=false");
    expect(url).toContain("limit=5");
  });

  it("returns an error on a non-OK response", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false, json: async () => ({ error: "Rate limited by Hugging Face." }) }) as unknown as Response));
    const res = await searchModels("gemma");
    expect(res).toEqual({ ok: false, error: "Rate limited by Hugging Face." });
  });

  it("falls back when the backend is unreachable", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("offline"); }));
    const res = await searchModels("gemma");
    expect(res).toEqual({ ok: false, error: "Could not reach the backend." });
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npm test src/lib/client/hf.test.ts`
Expected: FAIL — `searchModels` not defined.

**Step 3: Write the minimal implementation**

```ts
// src/lib/client/hf.ts — add (keep existing importRepo/normalizeRepo)
import { hfSearchResultSchema } from "@/lib/core";
import type { HfSearchResult, HfSearchSort } from "@/lib/core";
import { z } from "zod";

const resultsSchema = z.array(hfSearchResultSchema);

export type SearchResponse =
  | { ok: true; results: HfSearchResult[] }
  | { ok: false; error: string };

export async function searchModels(
  query: string,
  options: { sort?: HfSearchSort; ggufOnly?: boolean; limit?: number } = {},
): Promise<SearchResponse> {
  const params = new URLSearchParams({
    query,
    sort: options.sort ?? "downloads",
    ggufOnly: String(options.ggufOnly ?? true),
    limit: String(options.limit ?? 20),
  });
  try {
    const response = await fetch(`/api/hf/search?${params.toString()}`);
    const body = await response.json();
    if (!response.ok) return { ok: false, error: body?.error ?? "Search failed." };
    const parsed = resultsSchema.safeParse(body.results);
    if (!parsed.success) return { ok: false, error: "Unexpected response from server." };
    return { ok: true, results: parsed.data };
  } catch {
    return { ok: false, error: "Could not reach the backend." };
  }
}
```

**Step 4: Run test to verify it passes**

Run: `npm test src/lib/client/hf.test.ts`
Expected: PASS.

**Step 5: Commit**

```bash
git add src/lib/client/hf.ts src/lib/client/hf.test.ts
git commit -m "feat(client): searchModels wrapper for /api/hf/search"
```

---

## Task 6: Debounced search dialog + page wiring (UI)

**Files:**
- Create: `src/hooks/useDebouncedValue.ts`
- Create: `src/components/catalogue/HfSearchDialog.tsx`
- Modify: `src/app/page.tsx` (render `<HfSearchDialog />` beside `<HfImportDialog />`)
- Test: `src/hooks/useDebouncedValue.test.ts`, `src/components/catalogue/HfSearchDialog.test.tsx`

**Acceptance Criteria:**
- [ ] `useDebouncedValue<T>(value: T, delayMs: number): T` returns the latest value only after `delayMs` of no changes (timer-based; cleans up on unmount).
- [ ] The dialog's text input has accessible label `"Search Hugging Face"`; typing updates a debounced query (300 ms) that triggers `searchModels`.
- [ ] Controls: a **sort** `<select>` (`Downloads` / `Likes` / `Recently updated` → `downloads`/`likes`/`lastModified`) and a **GGUF only** checkbox (default checked) — changing either re-runs the search.
- [ ] States: shows a loading indicator while fetching, an empty-state message when results are `[]` for a non-empty query, and an inline error message on `{ ok: false }` — none of these crash or touch the calculator.
- [ ] Each result row renders `id`, formatted `downloads` and `likes`, and an **Import** button that calls the existing `importRepo(result.id)` then `useCatalogue.addEntry(entry)` on success; a per-row status reflects importing/imported/error.
- [ ] The search input, controls, and Import buttons are **disabled with a tooltip** ("Available when the backend is running") when `useServerFeatures().hfSearch` is false (guards R9 — offline-safe).
- [ ] No memory math in the component (golden rule); numbers shown are listing counts (downloads/likes), formatted only.
- [ ] Import reuses `importRepo`/`addEntry` — no second copy of the import logic.

**Step 1: Write the failing tests**

```ts
// src/hooks/useDebouncedValue.test.ts
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useDebouncedValue } from "./useDebouncedValue";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("useDebouncedValue", () => {
  it("returns the latest value only after the delay", () => {
    const { result, rerender } = renderHook(({ v }) => useDebouncedValue(v, 300), {
      initialProps: { v: "a" },
    });
    expect(result.current).toBe("a");
    rerender({ v: "ab" });
    expect(result.current).toBe("a");
    act(() => vi.advanceTimersByTime(300));
    expect(result.current).toBe("ab");
  });
});
```

```tsx
// src/components/catalogue/HfSearchDialog.test.tsx
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { HfSearchDialog } from "./HfSearchDialog";
import { useCatalogue } from "@/hooks/useCatalogue";
import { useServerFeatures } from "@/hooks/useServerFeatures";
import { builtinCatalogue } from "@/lib/core";
import * as client from "@/lib/client/hf";

vi.mock("@/hooks/useServerFeatures", () => ({ useServerFeatures: vi.fn() }));

const searchResult = {
  id: "unsloth/gemma-4-E4B-it-GGUF", owner: "unsloth", name: "gemma-4-E4B-it-GGUF",
  downloads: 917225, likes: 510, gguf: true, pipelineTag: "image-text-to-text",
  lastModified: "2026-06-09T14:52:17.000Z", gated: false,
};
const importedEntry = {
  id: "gemma-4-e4b-it-gguf", displayName: "gemma-4-E4B-it-GGUF", quants: { Q4_K_M: 100 },
  mmproj: 0, vision: false, arch: "dense", kvRate: 0.025, base: 2000, params: 0, activeParams: 0, source: "hf",
};

beforeEach(() => {
  useCatalogue.setState({ catalogue: builtinCatalogue });
  vi.mocked(useServerFeatures).mockReturnValue({ hfImport: true, hfSearch: true, tokenEstimate: true, llamaBridge: false });
});
afterEach(() => vi.restoreAllMocks());

describe("HfSearchDialog", () => {
  it("searches and imports a chosen result via the existing import flow", async () => {
    vi.spyOn(client, "searchModels").mockResolvedValue({ ok: true, results: [searchResult] });
    vi.spyOn(client, "importRepo").mockResolvedValue({ ok: true, entry: importedEntry as never });

    render(<HfSearchDialog />);
    fireEvent.change(screen.getByLabelText("Search Hugging Face"), { target: { value: "gemma" } });

    await waitFor(() => expect(screen.getByText("unsloth/gemma-4-E4B-it-GGUF")).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: /import/i }));

    await waitFor(() =>
      expect(useCatalogue.getState().catalogue.some((m) => m.id === "gemma-4-e4b-it-gguf")).toBe(true),
    );
    expect(client.importRepo).toHaveBeenCalledWith("unsloth/gemma-4-E4B-it-GGUF");
  });

  it("shows an empty state when there are no results", async () => {
    vi.spyOn(client, "searchModels").mockResolvedValue({ ok: true, results: [] });
    render(<HfSearchDialog />);
    fireEvent.change(screen.getByLabelText("Search Hugging Face"), { target: { value: "zzzz" } });
    await waitFor(() => expect(screen.getByText(/no models/i)).toBeInTheDocument());
  });

  it("shows an error without touching the calculator", async () => {
    vi.spyOn(client, "searchModels").mockResolvedValue({ ok: false, error: "Rate limited by Hugging Face." });
    render(<HfSearchDialog />);
    fireEvent.change(screen.getByLabelText("Search Hugging Face"), { target: { value: "gemma" } });
    await waitFor(() => expect(screen.getByText("Rate limited by Hugging Face.")).toBeInTheDocument());
    expect(useCatalogue.getState().catalogue).toEqual(builtinCatalogue);
  });

  it("disables the search when the backend is unavailable", () => {
    vi.mocked(useServerFeatures).mockReturnValue({ hfImport: false, hfSearch: false, tokenEstimate: false, llamaBridge: false });
    render(<HfSearchDialog />);
    expect(screen.getByLabelText("Search Hugging Face")).toBeDisabled();
  });
});
```

**Step 2: Run tests to verify they fail**

Run: `npm test src/hooks/useDebouncedValue.test.ts src/components/catalogue/HfSearchDialog.test.tsx`
Expected: FAIL — hook and component not defined.

**Step 3: Write the minimal implementation**

```ts
// src/hooks/useDebouncedValue.ts
"use client";

import { useEffect, useState } from "react";

export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(id);
  }, [value, delayMs]);
  return debounced;
}
```

```tsx
// src/components/catalogue/HfSearchDialog.tsx
"use client";

import { useEffect, useState } from "react";
import { useCatalogue } from "@/hooks/useCatalogue";
import { useServerFeatures } from "@/hooks/useServerFeatures";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { importRepo, searchModels } from "@/lib/client/hf";
import type { HfSearchResult, HfSearchSort } from "@/lib/core";

const numberFormat = new Intl.NumberFormat();

export function HfSearchDialog() {
  const addEntry = useCatalogue((s) => s.addEntry);
  const { hfSearch } = useServerFeatures();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<HfSearchSort>("downloads");
  const [ggufOnly, setGgufOnly] = useState(true);
  const [results, setResults] = useState<HfSearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [rowStatus, setRowStatus] = useState<Record<string, string>>({});
  const debouncedQuery = useDebouncedValue(query.trim(), 300);

  useEffect(() => {
    if (!hfSearch || debouncedQuery.length === 0) {
      setResults([]);
      setError("");
      return;
    }
    let active = true;
    setLoading(true);
    setError("");
    searchModels(debouncedQuery, { sort, ggufOnly }).then((response) => {
      if (!active) return;
      setLoading(false);
      if (response.ok) setResults(response.results);
      else setError(response.error);
    });
    return () => {
      active = false;
    };
  }, [hfSearch, debouncedQuery, sort, ggufOnly]);

  async function importResult(result: HfSearchResult) {
    setRowStatus((s) => ({ ...s, [result.id]: "Importing…" }));
    const outcome = await importRepo(result.id);
    if (outcome.ok) {
      addEntry(outcome.entry);
      setRowStatus((s) => ({ ...s, [result.id]: "Imported" }));
    } else {
      setRowStatus((s) => ({ ...s, [result.id]: outcome.error }));
    }
  }

  const disabledHint = hfSearch ? undefined : "Available when the backend is running";

  return (
    <div className="mb-4">
      <div className="flex gap-1.5">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search models, e.g. gemma"
          aria-label="Search Hugging Face"
          disabled={!hfSearch}
          title={disabledHint}
          className="flex-1 rounded-md border border-border bg-panel-2 px-2 py-1.5 font-mono text-[12px] disabled:opacity-50"
        />
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as HfSearchSort)}
          disabled={!hfSearch}
          aria-label="Sort results"
          className="rounded-md border border-border bg-panel-2 px-2 py-1.5 text-[12px] disabled:opacity-50"
        >
          <option value="downloads">Downloads</option>
          <option value="likes">Likes</option>
          <option value="lastModified">Recently updated</option>
        </select>
      </div>

      <label className="mt-1.5 flex items-center gap-1.5 text-[11.5px] text-dim">
        <input
          type="checkbox"
          checked={ggufOnly}
          onChange={(e) => setGgufOnly(e.target.checked)}
          disabled={!hfSearch}
        />
        GGUF only
      </label>

      {loading ? <p className="mt-1.5 text-[11.5px] text-dim">Searching…</p> : null}
      {error ? <p className="mt-1.5 text-[11.5px] text-bad">{error}</p> : null}
      {!loading && !error && debouncedQuery && results.length === 0 ? (
        <p className="mt-1.5 text-[11.5px] text-dim">No models found.</p>
      ) : null}

      {results.length > 0 ? (
        <ul className="mt-2 flex flex-col gap-1">
          {results.map((result) => (
            <li
              key={result.id}
              className="flex items-center justify-between gap-2 rounded-md border border-border bg-panel-2 px-2 py-1.5"
            >
              <div className="min-w-0">
                <p className="truncate font-mono text-[11.5px]">{result.id}</p>
                <p className="text-[10.5px] text-dim">
                  {numberFormat.format(result.downloads)} downloads · {numberFormat.format(result.likes)} likes
                  {result.pipelineTag ? ` · ${result.pipelineTag}` : ""}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {rowStatus[result.id] ? (
                  <span className="text-[10.5px] text-dim">{rowStatus[result.id]}</span>
                ) : null}
                <button
                  type="button"
                  onClick={() => importResult(result)}
                  disabled={!hfSearch}
                  className="rounded-md border border-border px-2 py-1 text-[11.5px] hover:border-accent hover:text-accent disabled:opacity-50"
                >
                  Import
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
```

```tsx
// src/app/page.tsx — render beside the existing import dialog
import { HfSearchDialog } from "@/components/catalogue/HfSearchDialog";
// ...inside the controls column, just above <HfImportDialog />:
<HfSearchDialog />
<HfImportDialog />
```

**Step 4: Run tests to verify they pass**

Run: `npm test src/hooks/useDebouncedValue.test.ts src/components/catalogue/HfSearchDialog.test.tsx`
Expected: PASS.
Manual check: `npm run dev`, search `gemma`, confirm GGUF-only + sort controls re-query, and importing a result adds it to the model picker.

**Step 5: Commit**

```bash
git add src/hooks/useDebouncedValue.ts src/hooks/useDebouncedValue.test.ts \
  src/components/catalogue/HfSearchDialog.tsx src/components/catalogue/HfSearchDialog.test.tsx \
  src/app/page.tsx
git commit -m "feat(ui): Hugging Face model search dialog with filters and one-click import"
```

---

## Task 7: Verify end-to-end

**Acceptance Criteria:**
- [ ] `npm test` is all green.
- [ ] `npm run lint` is clean — boundary rules intact: `lib/core/hf-search.ts` imports nothing but local modules/zod; `src/components` imports no `src/server` or `node:*`.
- [ ] `npx tsc --noEmit` reports no type errors.
- [ ] `npm run build` succeeds.
- [ ] With `docker compose up` (app on **port 8462**): `curl 'http://localhost:8462/api/hf/search?query=gemma&sort=downloads&limit=5'` returns a `results` array of `owner/name` listings; a second identical request is served from the short-TTL `/data` cache (no upstream call — verify in logs).
- [ ] In the UI, searching and clicking **Import** on a result populates the model picker with correct per-quant sizes (via the existing `/api/hf/import`).
- [ ] With the backend stopped, the search input/controls render disabled and the calculator still computes (R9).
- [ ] No code path in the search feature fetches a `.gguf` weight or any `resolve` URL.

**Steps:**

```bash
npm test && npm run lint && npx tsc --noEmit && npm run build
docker compose up --build -d
curl 'http://localhost:8462/api/hf/search?query=gemma&sort=downloads&limit=5'
curl 'http://localhost:8462/api/hf/search?query=gemma&sort=downloads&limit=5'   # second call → cache
docker compose logs web | grep -i "hf-search"   # confirm one upstream fetch, second from cache
docker compose down
```

Commit any fixes: `git commit -am "test: verify Hugging Face model search end-to-end"`.

---

## Execution Handoff

Plan saved to `docs/plans/2026-06-19-huggingface-model-search.md`. Choose execution:

1. **Subagent-Driven (this session)** — fresh subagent per task, review between tasks (REQUIRED SUB-SKILL: superpowers:subagent-driven-development).
2. **Parallel Subagent-Driven (this session)** — Task 1 (pure mapper + schemas) must land first; then Task 2 (service) and Task 5 (client wrapper) are independent of each other, and Task 4 (feature flag) is independent of both. Task 3 (route) depends on Tasks 1–2; Task 6 (UI) depends on Tasks 4–5; Task 7 is last (REQUIRED SUB-SKILL: superpowers:dispatching-parallel-agents).
3. **Parallel Session (separate)** — new session in a worktree (REQUIRED SUB-SKILL: superpowers:executing-plans).
