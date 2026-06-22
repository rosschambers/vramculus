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
