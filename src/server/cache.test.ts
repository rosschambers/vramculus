import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtemp, rm, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readCache, writeCache, cacheKey } from "./cache";

let dir: string;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "vramculus-cache-test-"));
  process.env.CACHE_DIR = dir;
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
  delete process.env.CACHE_DIR;
});

describe("filesystem cache", () => {
  it("writes then reads a fresh value", async () => {
    await writeCache("thing", { a: 1 });
    const value = await readCache<{ a: number }>("thing", 60_000);
    expect(value).toEqual({ a: 1 });
  });

  it("returns null for a stale value", async () => {
    await writeCache("thing", { a: 1 });
    const value = await readCache("thing", 0);
    expect(value).toBeNull();
  });

  it("returns null for a missing key", async () => {
    expect(await readCache("absent", 60_000)).toBeNull();
  });

  it("sanitizes keys so they cannot escape the cache dir", async () => {
    await writeCache(cacheKey("../../etc/passwd"), { ok: true });
    const files = await readdir(dir);
    expect(files.every((f) => !f.includes("/"))).toBe(true);
    expect(files).toHaveLength(1);
  });
});
