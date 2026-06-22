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
