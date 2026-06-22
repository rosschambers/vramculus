import { z } from "zod";
import { hfSearchResultSchema, modelEntrySchema } from "@/lib/core";
import type { HfSearchResult, HfSearchSort, ModelEntry } from "@/lib/core";

const REPO_PATTERN = /^[\w.-]+\/[\w.-]+$/;

/** Extract `owner/name` from a full Hugging Face URL or a bare `owner/name`. */
export function normalizeRepo(input: string): string | null {
  const trimmed = input.trim();
  const fromUrl = trimmed.match(/huggingface\.co\/([\w.-]+\/[\w.-]+)/);
  if (fromUrl) return fromUrl[1];
  if (REPO_PATTERN.test(trimmed)) return trimmed;
  return null;
}

export type ImportResult =
  | { ok: true; entry: ModelEntry }
  | { ok: false; error: string };

/** Call the import endpoint and validate the returned entry. */
export async function importRepo(repo: string): Promise<ImportResult> {
  try {
    const response = await fetch(`/api/hf/import?repo=${encodeURIComponent(repo)}`);
    const body = await response.json();
    if (!response.ok) return { ok: false, error: body?.error ?? "Import failed." };
    const parsed = modelEntrySchema.safeParse(body.entry);
    if (!parsed.success) return { ok: false, error: "Unexpected response from server." };
    return { ok: true, entry: parsed.data };
  } catch {
    return { ok: false, error: "Could not reach the backend." };
  }
}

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
