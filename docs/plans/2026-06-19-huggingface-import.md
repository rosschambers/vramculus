# Hugging Face Metadata Import (R25) Implementation Plan

> **For OpenCode:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Let a user paste a Hugging Face GGUF repo (e.g. `bartowski/google_gemma-3-4b-it-GGUF`) and have its quants, real per-quant file sizes, mmproj size, and an architecture tag appear in the calculator catalogue — read-only metadata, never weights.

**Architecture:** A pure mapping layer in `src/lib/core` (filename → quant label, tree listing → `ModelEntry`) that is fully unit-testable with no I/O, plus a thin server tier in `src/server` that fetches from the Hugging Face Hub API, derives architecture from `config.json`, and caches results to the `/data` filesystem volume. A single Route Handler (`/api/hf/import`) wires them together; the UI adds an import dialog and merges the result into the client-side catalogue. See [`../ARCHITECTURE.md` → Hugging Face Import](../ARCHITECTURE.md#hugging-face-import-r25).

**Tech Stack:** Next.js Route Handlers (Node), zod, Vitest, the global `fetch`. No new runtime dependencies.

**Assumptions:**
- The foundation plan (`2026-06-19-vramculus-nextjs-foundation.md`) is complete: `src/lib/core` exists with `ModelEntry`/`Setup` types, `catalogue.json`, the zod schemas, `GET /api/health` returns a `features` object, and `useServerFeatures` gates server-only controls.
- The Hugging Face Hub tree API `GET https://huggingface.co/api/models/{repo}/tree/main?recursive=true` returns an array of `{ type, size, path, lfs?: { size } }`. **Verified** against `bartowski/google_gemma-3-4b-it-GGUF`: quant files appear as `google_gemma-3-4b-it-Q4_K_M.gguf` (size `2489758112` bytes), vision projectors as `mmproj-...gguf`, importance matrices as `*.imatrix`. Sizes are bytes; the catalogue stores **MiB** (`bytes / 1048576`).
- `config.json` is fetched from `https://huggingface.co/{repo}/resolve/main/config.json`. It may be absent on some GGUF-only repos; the importer must tolerate that and fall back to a default arch tag.
- `HF_TOKEN` is an optional env var; when set, send `Authorization: Bearer $HF_TOKEN` for higher rate limits and gated repos the user can access.
- Non-goal stands: fetch metadata only. Never request `resolve/main/*.gguf`.

---

## Reference data (from the verified tree response)

Quant filename → label is the substring between the repo's model stem and `.gguf`. Examples to test against:

| Filename | Quant label | Bytes | MiB (÷1048576) |
| --- | --- | --- | --- |
| `google_gemma-3-4b-it-Q4_K_M.gguf` | `Q4_K_M` | 2489758112 | ≈ 2374.4 |
| `google_gemma-3-4b-it-Q8_0.gguf` | `Q8_0` | 4130226592 | ≈ 3938.9 |
| `google_gemma-3-4b-it-IQ2_M.gguf` | `IQ2_M` | 1537868192 | ≈ 1466.6 |
| `mmproj-google_gemma-3-4b-it-f16.gguf` | _(mmproj, not a quant)_ | 851251104 | ≈ 811.8 |
| `google_gemma-3-4b-it.imatrix` | _(ignored)_ | — | — |

Rules:
- A file is a **quant** if it ends `.gguf` and does **not** start with `mmproj`.
- A file is the **mmproj** if its basename starts with `mmproj` and ends `.gguf`; prefer an `f16` variant, else the first one. `vision = true` when any mmproj exists.
- Ignore `.imatrix`, `.md`, `.gitattributes`, and any non-`.gguf` file.
- The quant label is the filename segment after the longest common stem and before `.gguf`; in practice, strip the trailing `-<LABEL>.gguf`. Labels include `Q*`, `IQ*`, `bf16`, `f16`.

---

## Task 1: Quant filename parser (pure, in `lib/core`)

**Files:**
- Create: `src/lib/core/hf-parse.ts`
- Test: `src/lib/core/hf-parse.test.ts`
- Modify: `src/lib/core/index.ts` (export)

**Acceptance Criteria:**
- [ ] `parseQuantLabel(path: string): string | null` returns `"Q4_K_M"` for `google_gemma-3-4b-it-Q4_K_M.gguf`, `"IQ2_M"` for the IQ2_M file, `"bf16"` for the bf16 file.
- [ ] Returns `null` for `mmproj-...gguf`, `*.imatrix`, `README.md`, `.gitattributes`.
- [ ] `isMmproj(path: string): boolean` is `true` only for basenames starting `mmproj` and ending `.gguf`.
- [ ] `bytesToMiB(bytes: number): number` returns `bytes / 1048576` rounded to 1 decimal.
- [ ] No I/O, no `react`/`next`/`node:*` imports.

**Step 1 (test):** Encode the [reference table](#reference-data-from-the-verified-tree-response) rows as assertions, plus the null/ignored cases.
**Step 2:** Run `npm test src/lib/core/hf-parse.test.ts` → FAIL.
**Step 3:** Implement the three functions. Derive the label by removing the longest leading stem shared with the repo model name; the pragmatic rule is: take the basename without `.gguf`, split on `-`, and join the trailing segments that match a quant pattern `/^(I?Q\d.*|bf16|f16|f32)$/i`.
**Step 4:** Run the test → PASS.
**Step 5: Commit** `git commit -am "feat(core): parse Hugging Face GGUF filenames into quant labels"`

---

## Task 2: Tree listing → ModelEntry mapper (pure, in `lib/core`)

**Files:**
- Create: `src/lib/core/hf-map.ts`
- Test: `src/lib/core/hf-map.test.ts`
- Modify: `src/lib/core/index.ts`

**Acceptance Criteria:**
- [ ] `mapTreeToEntry(repo: string, tree: HfTreeFile[], config?: HfConfig): ModelEntry` is a pure function.
- [ ] Given the verified Gemma tree, the result's `quants` has `Q4_K_M ≈ 2374.4` (MiB) and excludes the mmproj and imatrix files.
- [ ] `mmproj` is set from the preferred mmproj file (`f16` if present) in MiB; `vision === true`.
- [ ] `id` is derived from `repo` (slugified `owner/name` → `owner__name` or last path segment, pick one and test it); `displayName` is the repo's model name; `source === "hf"`.
- [ ] `arch` derives from `config`: `architectures`/`model_type` containing `gemma` → `"swa"`; presence of `num_experts`/`num_local_experts` → `"moe"`; else `"dense"`. With no `config`, defaults to `"dense"` and sets a flag `archInferred: true`.
- [ ] `kvRate`, `base`, `params`, `activeParams` are filled from `config` where available, else conservative defaults documented in the file.
- [ ] Result passes the `ModelEntry` zod schema from `lib/core/schema.ts`.

**Step 1 (test):** Use a trimmed copy of the verified tree JSON as a fixture; assert the quant map sizes, mmproj, vision, arch (with and without a `config`), and schema validity.
**Step 2:** `npm test src/lib/core/hf-map.test.ts` → FAIL.
**Step 3:** Implement `mapTreeToEntry` using `parseQuantLabel`/`isMmproj`/`bytesToMiB`. Document the default coefficients with comments referencing ARCHITECTURE's KV model.
**Step 4:** Run → PASS.
**Step 5: Commit** `git commit -am "feat(core): map HF tree listing to a ModelEntry"`

---

## Task 3: Filesystem cache (server)

**Files:**
- Create: `src/server/cache.ts`
- Test: `src/server/cache.test.ts`

**Acceptance Criteria:**
- [ ] `readCache<T>(key: string, ttlMs: number): Promise<T | null>` returns parsed JSON when the file exists and is newer than `ttlMs`, else `null`.
- [ ] `writeCache(key, value): Promise<void>` writes `${CACHE_DIR}/${key}.json` atomically (write temp, rename), creating dirs as needed.
- [ ] `CACHE_DIR` defaults to `/data`, falling back to `os.tmpdir()/vramculus-cache` when unset or unwritable.
- [ ] Keys are sanitized (no `/` traversal): `owner/name` → `hf__owner__name`.
- [ ] Tests use a temp dir via `CACHE_DIR` override and cover hit, miss, and stale cases.

**Step 1 (test):** write → read hit; read with `ttlMs: 0` → stale miss; read absent key → null; key with slashes does not escape the dir.
**Step 2:** `npm test src/server/cache.test.ts` → FAIL.
**Step 3:** Implement with `node:fs/promises` and `node:os`/`node:path`. (This is server-only; `node:*` is allowed here, never in `lib/core`.)
**Step 4:** Run → PASS.
**Step 5: Commit** `git commit -am "feat(server): filesystem TTL cache"`

---

## Task 4: Hugging Face client (server)

**Files:**
- Create: `src/server/hf.ts`
- Test: `src/server/hf.test.ts`

**Acceptance Criteria:**
- [ ] `fetchRepoEntry(repo: string): Promise<ModelEntry>` fetches the tree API + `config.json`, calls `mapTreeToEntry`, and returns the entry.
- [ ] Sends `Authorization: Bearer` only when `HF_TOKEN` is set.
- [ ] Throws a typed `HfError` with `status` for: invalid repo shape (caught before fetch), 404 (repo not found), 401/403 (gated), and non-OK tree responses.
- [ ] A missing/404 `config.json` does not fail the import — the entry is returned with `archInferred: true`.
- [ ] **Never** requests any `*.gguf` resolve URL (assert no fetch call URL contains `resolve` + `.gguf`).
- [ ] Tests mock `global.fetch`; no real network.

**Step 1 (test):** mock fetch to return the verified tree + a Gemma `config.json`; assert the mapped entry. Add cases: 404 tree → `HfError(404)`; missing config → `archInferred: true`; token present → header sent. Assert the weights-download guard.
**Step 2:** `npm test src/server/hf.test.ts` → FAIL.
**Step 3:** Implement using `fetch`; validate `repo` with a zod `/^[\w.-]+\/[\w.-]+$/` schema first.
**Step 4:** Run → PASS.
**Step 5: Commit** `git commit -am "feat(server): Hugging Face metadata client"`

---

## Task 5: Route handler `/api/hf/import`

**Files:**
- Create: `src/app/api/hf/import/route.ts`
- Test: `src/app/api/hf/import/route.test.ts`

**Acceptance Criteria:**
- [ ] `GET /api/hf/import?repo=owner/name`: validates `repo` (zod), checks cache (`hf__owner__name`, TTL from `HF_CACHE_TTL_HOURS`, default 24h), on miss calls `fetchRepoEntry` then `writeCache`, returns `200 { entry }`.
- [ ] Missing/invalid `repo` → `400 { error, issues }`.
- [ ] `HfError` maps to its `status` (404/401/403) with `{ error }`; unexpected errors → `500 { error }` with no stack leaked.
- [ ] Cache hit returns without calling `fetchRepoEntry` (assert via mock).
- [ ] Handler body is thin (< ~30 lines); logic lives in `src/server`.

**Step 1 (test):** mock `src/server/hf` and `src/server/cache`; assert: valid repo cache-miss path writes cache and returns entry; cache-hit path skips fetch; bad repo → 400; `HfError(404)` → 404.
**Step 2:** `npm test src/app/api/hf/import/route.test.ts` → FAIL.
**Step 3:** Implement the handler.
**Step 4:** Run → PASS.
**Step 5: Commit** `git commit -am "feat(api): /api/hf/import route with caching"`

---

## Task 6: Enable the feature flag

**Files:**
- Modify: `src/app/api/health/route.ts`, `src/server/features.ts`

**Acceptance Criteria:**
- [ ] `GET /api/health` now returns `features.hfImport: true`.
- [ ] Existing health test updated and passing.

**Steps:** update the features object → run `npm test src/app/api/health/route.test.ts` → PASS → commit `feat: advertise hfImport feature in health`.

---

## Task 7: Import dialog + catalogue merge (UI)

**Files:**
- Create: `src/components/catalogue/HfImportDialog.tsx`, `src/lib/client/hf.ts`
- Modify: `src/hooks/useSetup.ts` (or a `useCatalogue` store) to hold runtime-merged entries; `src/components/catalogue/ModelPicker.tsx`
- Test: `src/components/catalogue/HfImportDialog.test.tsx`

**Acceptance Criteria:**
- [ ] The dialog accepts a repo URL or `owner/name`; a normalizer extracts `owner/name` from a full `https://huggingface.co/owner/name` URL.
- [ ] On submit it calls `/api/hf/import`, validates the response `entry` with the `ModelEntry` schema, and merges it into the catalogue (last-wins by `id`); the new model is then selectable in `ModelPicker`.
- [ ] The trigger button is disabled with a Tooltip when `useServerFeatures().hfImport` is false (offline / backend down — guards R9).
- [ ] Errors (400/404/gated) show an inline message in the dialog; the calculator is unaffected.
- [ ] Test mocks `fetch`; asserts a successful import adds the entry and a 404 shows an error without crashing.

**Step 1 (test):** render the dialog with mocked fetch (success and 404); assert merge and error handling; assert disabled state when feature flag false.
**Step 2:** `npm test src/components/catalogue/HfImportDialog.test.tsx` → FAIL.
**Step 3:** Implement the dialog, the `lib/client/hf.ts` fetch wrapper, the URL normalizer, and the catalogue merge.
**Step 4:** Run → PASS; manual check at `npm run dev` importing `bartowski/google_gemma-3-4b-it-GGUF`.
**Step 5: Commit** `git commit -am "feat(ui): Hugging Face import dialog and catalogue merge"`

---

## Task 8: Verify end-to-end

**Acceptance Criteria:**
- [ ] `npm test` all green; `npm run lint` clean (boundary rules intact — `lib/core` still pure); `npm run build` succeeds.
- [ ] In `docker compose up`, importing a real GGUF repo populates the picker with correct per-quant sizes and an arch tag; a second import of the same repo is served from `/data` cache (faster, no upstream call — verify by watching logs).
- [ ] With the backend stopped, the import control is disabled and the calculator still works.
- [ ] No code path fetches a `.gguf` weight file.

**Steps:**
```bash
npm test && npm run lint && npm run build
docker compose up --build -d
# import bartowski/google_gemma-3-4b-it-GGUF in the UI, then re-import to hit cache
docker compose logs web | grep -i hf   # confirm one upstream fetch, second served from cache
docker compose down
```
Commit any fixes: `git commit -am "test: verify HF import end-to-end"`.

---

## Execution Handoff

Plan saved to `docs/plans/2026-06-19-huggingface-import.md`. Choose execution:

1. **Subagent-Driven (this session)** — fresh subagent per task, review between tasks (REQUIRED SUB-SKILL: superpowers:subagent-driven-development).
2. **Parallel Subagent-Driven (this session)** — Tasks 1–2 (pure parsing) and Task 3 (cache) are independent and can run concurrently; Tasks 4→5→6→7 are sequential (REQUIRED SUB-SKILL: superpowers:dispatching-parallel-agents).
3. **Parallel Session (separate)** — new session in a worktree (REQUIRED SUB-SKILL: superpowers:executing-plans).
