# Token-Speed Estimate (R14/R26) Implementation Plan

> **For OpenCode:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Give each instance a rough, clearly-labeled-approximate tokens-per-second estimate driven by its active parameters, quant, and a hardware tier — so users can rule out painfully-slow configs before downloading.

**Architecture:** The estimate math is a pure function in `src/lib/core/estimate.ts` (memory-bandwidth roofline). The hardware-tier table (bandwidth + efficiency per tier) lives server-side behind `GET /api/estimate/tokens` so it can be tuned without a redeploy, with the built-in table also bundled in core so the estimate works offline at a coarse tier. The UI shows the number per instance with a permanent "approximate" marker. See [`../ARCHITECTURE.md` → Token-Speed Estimation](../ARCHITECTURE.md#token-speed-estimation-r14r26).

**Tech Stack:** TypeScript, zod, Vitest, Next.js Route Handlers. No new runtime dependencies.

**Assumptions:**
- The foundation plan is complete: `src/lib/core` has `ModelEntry` (with `params`/`activeParams`), `InstanceConfig`, `HardwareTier`, the catalogue, and the barrel `index.ts`. `/api/health` + `useServerFeatures` exist. The `useSetup` store and calculator components exist.
- The estimate is **directional only** (PRD non-goal P2 / R14). It must never be presented as a benchmark; the UI always renders an "≈ approximate" marker. This is a hard acceptance criterion, not a nicety.
- The roofline model used: a decode step must stream the active weights from memory once per token, so throughput is memory-bandwidth bound:
  `tokensPerSecond ≈ (bandwidthBytesPerSecond / activeBytesPerToken) × efficiency`,
  where `activeBytesPerToken = activeParams(billions) × 1e9 × bytesPerWeight(quant)`.
- Coefficients below are first-pass and **calibratable**; they are documented as estimates and live in data, not scattered through code. R26 later refines `bandwidthGBps` with a user-entered or detected value.
- `HardwareTier` is the union already defined in core: `"consumer-gpu" | "unified-apu" | "datacenter-gpu"`. `Setup` already has an optional `hardwareTier`.

---

## Reference coefficients (first-pass, documented as estimates)

Hardware tiers — representative memory bandwidth and a utilization efficiency:

| Tier | `bandwidthGBps` | `efficiency` | Rationale (representative parts) |
| --- | --- | --- | --- |
| `consumer-gpu` | 900 | 0.80 | RTX 3090 ≈ 936 GB/s, 4090 ≈ 1008 GB/s |
| `unified-apu` | 256 | 0.75 | Ryzen AI Max ≈ 256 GB/s; Apple M-Max ≈ 400, M-Ultra ≈ 800 (coarse middle) |
| `datacenter-gpu` | 2000 | 0.85 | A100 ≈ 2039 GB/s, H100 ≈ 3350 GB/s |

Bytes-per-weight by quant family (effective, includes metadata overhead):

| Quant pattern | `bytesPerWeight` |
| --- | --- |
| `f16` / `bf16` | 2.0 |
| `Q8*` | 1.06 |
| `Q6*` | 0.82 |
| `Q5*` | 0.69 |
| `Q4*` / `IQ4*` | 0.56 |
| `Q3*` / `IQ3*` | 0.43 |
| `Q2*` / `IQ2*` | 0.33 |
| fallback | 0.56 |

**Worked fixture — Gemma 4 26B-A4B (MoE), `activeParams = 4`, quant `Q4_K_XL`, tier `unified-apu`:**
- `activeBytesPerToken = 4e9 × 0.56 = 2.24e9` bytes
- `tokensPerSecond ≈ (256e9 × 0.75) / 2.24e9 ≈ 85.7` tok/s

**Worked fixture — dense 27B (`activeParams = 27`), quant `Q8_0`, tier `unified-apu`:**
- `activeBytesPerToken = 27e9 × 1.06 = 2.862e10`
- `tokensPerSecond ≈ (256e9 × 0.75) / 2.862e10 ≈ 6.7` tok/s

The 13× gap between MoE-active-4B and dense-27B is the whole point of the feature.

---

## Task 1: Bytes-per-weight + tier table (pure, in `lib/core`)

**Files:**
- Create: `src/lib/core/estimate-tables.ts`
- Test: `src/lib/core/estimate-tables.test.ts`
- Modify: `src/lib/core/index.ts`

**Acceptance Criteria:**
- [ ] `bytesPerWeight(quant: string): number` returns `2.0` for `f16`/`bf16`, `1.06` for `Q8_0`, `0.56` for `Q4_K_M` and `IQ4_XS`, `0.33` for `IQ2_M`, and the `0.56` fallback for an unrecognized label.
- [ ] `HARDWARE_TIERS: Record<HardwareTier, { bandwidthGBps: number; efficiency: number }>` matches the [reference table](#reference-coefficients-first-pass-documented-as-estimates).
- [ ] Matching is case-insensitive and pattern-based (e.g. any `Q4`/`IQ4` → 0.56).
- [ ] No I/O, no React/Next/Node imports.

**Step 1 (test):** assert each row of both tables, including the fallback and case-insensitivity.
**Step 2:** `npm test src/lib/core/estimate-tables.test.ts` → FAIL.
**Step 3:** implement with a documented comment block noting these are calibratable estimates.
**Step 4:** run → PASS.
**Step 5: Commit** `git commit -am "feat(core): hardware-tier and bytes-per-weight tables for tok/s"`

---

## Task 2: Roofline estimate function (pure, in `lib/core`)

**Files:**
- Create: `src/lib/core/estimate.ts`
- Test: `src/lib/core/estimate.test.ts`
- Modify: `src/lib/core/index.ts`

**Acceptance Criteria:**
- [ ] `estimateTokensPerSecond(model: ModelEntry, quant: string, tier: HardwareTier): { tokensPerSecond: number; approximate: true }`.
- [ ] Gemma MoE fixture (`activeParams 4`, `Q4_K_XL`, `unified-apu`) returns `tokensPerSecond` ≈ `85.7` (±1).
- [ ] Dense fixture (`activeParams 27`, `Q8_0`, `unified-apu`) returns ≈ `6.7` (±0.5).
- [ ] `approximate` is always literally `true`.
- [ ] `activeParams <= 0` returns `tokensPerSecond: 0` (no divide-by-zero).
- [ ] Uses `bytesPerWeight` + `HARDWARE_TIERS` from Task 1; no duplicated constants.

**Step 1 (test):** encode both worked fixtures and the zero-guard.
**Step 2:** `npm test src/lib/core/estimate.test.ts` → FAIL.
**Step 3:** implement the roofline formula.
**Step 4:** run → PASS.
**Step 5: Commit** `git commit -am "feat(core): roofline tokens-per-second estimate"`

---

## Task 3: Estimate endpoint `/api/estimate/tokens`

**Files:**
- Create: `src/server/estimate.ts` (server wrapper that owns the tunable tier table)
- Create: `src/app/api/estimate/tokens/route.ts`
- Test: `src/app/api/estimate/tokens/route.test.ts`

**Acceptance Criteria:**
- [ ] `POST /api/estimate/tokens` body `{ modelId, quant, tier }` (zod-validated) returns `200 { tokensPerSecond, tier, approximate: true }`.
- [ ] Unknown `modelId` → `404 { error }`; invalid body → `400 { error, issues }`.
- [ ] The server may override `HARDWARE_TIERS` via env later, but defaults to the core table; the route stays a thin translator.
- [ ] Resolves the model from the built-in catalogue (community/HF merge is out of scope here).

**Step 1 (test):** mock nothing heavy — call the handler with a valid body (Gemma) and assert the number ≈ 85.7; invalid body → 400; unknown model → 404.
**Step 2:** `npm test src/app/api/estimate/tokens/route.test.ts` → FAIL.
**Step 3:** implement `src/server/estimate.ts` (calls core) and the route.
**Step 4:** run → PASS.
**Step 5: Commit** `git commit -am "feat(api): /api/estimate/tokens route"`

---

## Task 4: Enable the feature flag

**Files:**
- Modify: `src/server/features.ts`, `src/app/api/health/route.test.ts`

**Acceptance Criteria:**
- [ ] `serverFeatures().tokenEstimate === true`.
- [ ] The health route test is updated and passes.

**Steps:** flip the flag → update + run the health test → PASS → commit `feat: advertise tokenEstimate feature`.

---

## Task 5: Hardware-tier selector (R21) in the UI

**Files:**
- Modify: `src/hooks/useSetup.ts` (add `setHardwareTier`), `src/app/page.tsx`
- Create: `src/components/calculator/HardwareTierSelect.tsx`
- Test: `src/hooks/useSetup.test.ts` (extend)

**Acceptance Criteria:**
- [ ] The store has `setHardwareTier(tier: HardwareTier)` updating `setup.hardwareTier`.
- [ ] A select offers the three tiers with readable labels (Consumer GPU / Unified-memory APU / Datacenter GPU); default when unset is `unified-apu`.
- [ ] Selecting a tier persists into `Setup` (so it round-trips through share/export — R10/R19).
- [ ] No math in the component.

**Steps:** extend the store test for `setHardwareTier` → FAIL → implement store action + select + wire into the controls pane → PASS → commit `feat(ui): hardware tier selector (R21)`.

---

## Task 6: Per-instance estimate display (offline-safe)

**Files:**
- Create: `src/components/calculator/SpeedEstimate.tsx`
- Modify: `src/components/calculator/InstanceCard.tsx` (render the estimate), `src/app/page.tsx`
- Test: `src/components/calculator/SpeedEstimate.test.tsx`

**Acceptance Criteria:**
- [ ] Each enabled instance shows `≈ N tok/s` computed **client-side from `lib/core`** using the setup's tier (works offline — the estimate does not require the backend).
- [ ] The label always includes an "approximate" affordance (the `≈` glyph plus a tooltip "rough estimate, not a benchmark"). Asserted by test.
- [ ] A non-MoE dense model shows a markedly lower number than an MoE with small active params at the same tier (sanity asserted with two rendered instances).
- [ ] When `useServerFeatures().tokenEstimate` is true, the component may optionally call `/api/estimate/tokens` for the server-tuned table; if the call fails it silently falls back to the core estimate (guards R9).

**Steps:** test (render with a known model/tier, assert `≈`, the tok/s text, and the dense-vs-MoE ordering) → FAIL → implement `SpeedEstimate` reading core; wire into `InstanceCard` → PASS → commit `feat(ui): per-instance approximate tok/s estimate (R14)`.

---

## Task 7: Verify

**Acceptance Criteria:**
- [ ] `npm test` green; `npm run lint` clean; `npx tsc --noEmit` clean; `npm run build` succeeds.
- [ ] In `docker compose up`, each instance shows an `≈ tok/s` figure; switching the hardware tier changes every figure; the figure persists across a share-link round-trip.
- [ ] With the backend stopped, estimates still render (computed in core).
- [ ] The word "approximate" / `≈` is present wherever a tok/s number is shown.

**Steps:**
```bash
npm test && npm run lint && npx tsc --noEmit && npm run build
docker build -t vramculus-web:latest . && docker run -d --name vramculus-test -p 3001:3000 vramculus-web:latest
curl -s -X POST localhost:3001/api/estimate/tokens -H 'content-type: application/json' \
  -d '{"modelId":"gemma-4-26b-a4b","quant":"Q4_K_XL","tier":"unified-apu"}'
docker rm -f vramculus-test
```
Commit any fixes: `git commit -am "test: verify tok/s estimate end-to-end"`.

---

## Out of scope (later)

- **R26 system-aware refinement:** let the user enter or detect real memory bandwidth instead of the coarse tier; multiply the same roofline by the measured number.
- **Thinking-latency skew (R23):** thinking-enabled instances emit more output tokens, raising effective time-to-completion — model as a separate time-to-answer figure, not a change to raw tok/s.
- **Prefill vs decode:** this plan models decode (the bandwidth-bound steady state) only; prefill/throughput-under-load is a different model.

---

## Execution Handoff

Plan saved to `docs/plans/2026-06-19-token-speed-estimate.md`. Choose execution:

1. **Subagent-Driven (this session)** — fresh subagent per task (REQUIRED SUB-SKILL: superpowers:subagent-driven-development).
2. **Parallel Subagent-Driven** — Tasks 1→2 are sequential (2 depends on 1); 5 and 6 depend on 2; limited parallelism (REQUIRED SUB-SKILL: superpowers:dispatching-parallel-agents).
3. **Parallel Session (separate)** — new session with superpowers:executing-plans.
