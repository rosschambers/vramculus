import { z } from "zod";
import type { ModelEntry } from "@/lib/core";
import { fetchRepoEntry, HfError } from "@/server/hf";
import { readCache, writeCache } from "@/server/cache";

const repoSchema = z.string().regex(/^[\w.-]+\/[\w.-]+$/, "Expected owner/name.");

function ttlMs(): number {
  return Number(process.env.HF_CACHE_TTL_HOURS ?? 24) * 3_600_000;
}

export async function GET(request: Request) {
  const repo = new URL(request.url).searchParams.get("repo");
  const parsed = repoSchema.safeParse(repo);
  if (!parsed.success) {
    return Response.json({ error: "Invalid or missing repo.", issues: parsed.error.issues }, { status: 400 });
  }

  const key = `hf-${parsed.data}`;
  try {
    const cached = await readCache<ModelEntry>(key, ttlMs());
    if (cached) return Response.json({ entry: cached, cached: true });

    const entry = await fetchRepoEntry(parsed.data);
    await writeCache(key, entry);
    return Response.json({ entry, cached: false });
  } catch (error) {
    if (error instanceof HfError) {
      return Response.json({ error: error.message }, { status: error.status });
    }
    return Response.json({ error: "Import failed." }, { status: 500 });
  }
}
