import { mapTreeToEntry } from "@/lib/core";
import type { HfConfig, HfTreeFile, ModelEntry } from "@/lib/core";

const REPO_PATTERN = /^[\w.-]+\/[\w.-]+$/;

export class HfError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "HfError";
  }
}

function hfFetch(url: string): Promise<Response> {
  const headers: Record<string, string> = {};
  const token = process.env.HF_TOKEN;
  if (token) headers.Authorization = `Bearer ${token}`;
  return fetch(url, { headers });
}

/**
 * Fetch read-only metadata for a Hugging Face GGUF repo and map it to a
 * ModelEntry. Never downloads, hosts, or proxies weight files.
 */
export async function fetchRepoEntry(repo: string): Promise<ModelEntry> {
  if (!REPO_PATTERN.test(repo)) throw new HfError(`Invalid repo: ${repo}`, 400);

  const treeResponse = await hfFetch(
    `https://huggingface.co/api/models/${repo}/tree/main?recursive=true`,
  );
  if (treeResponse.status === 404) throw new HfError("Repo not found.", 404);
  if (treeResponse.status === 401 || treeResponse.status === 403) {
    throw new HfError("Repo is gated or requires authorization.", treeResponse.status);
  }
  if (!treeResponse.ok) throw new HfError("Hugging Face request failed.", 502);

  const tree = (await treeResponse.json()) as HfTreeFile[];

  let config: HfConfig | undefined;
  try {
    const configResponse = await hfFetch(
      `https://huggingface.co/${repo}/resolve/main/config.json`,
    );
    if (configResponse.ok) config = (await configResponse.json()) as HfConfig;
  } catch {
    // config.json is optional — fall back to inferred arch
  }

  return mapTreeToEntry(repo, tree, config);
}
