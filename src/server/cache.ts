import { mkdir, readFile, writeFile, rename, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** Sanitize an arbitrary key into a safe filename (no path traversal). */
export function cacheKey(key: string): string {
  return key.replace(/[^a-z0-9_-]+/gi, "_").replace(/^_+|_+$/g, "");
}

async function ensureCacheDir(): Promise<string> {
  const preferred = process.env.CACHE_DIR ?? "/data";
  try {
    await mkdir(preferred, { recursive: true });
    return preferred;
  } catch {
    const fallback = join(tmpdir(), "vramculus-cache");
    await mkdir(fallback, { recursive: true });
    return fallback;
  }
}

function fileFor(dir: string, key: string): string {
  return join(dir, `${cacheKey(key)}.json`);
}

/** Read a cached JSON value if it exists and is newer than ttlMs; else null. */
export async function readCache<T>(key: string, ttlMs: number): Promise<T | null> {
  const dir = await ensureCacheDir();
  const file = fileFor(dir, key);
  try {
    const info = await stat(file);
    if (Date.now() - info.mtimeMs >= ttlMs) return null;
    return JSON.parse(await readFile(file, "utf8")) as T;
  } catch {
    return null;
  }
}

/** Write a JSON value atomically (temp file + rename). */
export async function writeCache(key: string, value: unknown): Promise<void> {
  const dir = await ensureCacheDir();
  const file = fileFor(dir, key);
  const temp = `${file}.${process.pid}.tmp`;
  await writeFile(temp, JSON.stringify(value), "utf8");
  await rename(temp, file);
}
