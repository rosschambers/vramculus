# vramculus Next.js Foundation Implementation Plan

> **For OpenCode:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Stand up the Next.js full-stack app in a Docker container, port the prototype's memory model into a pure, tested `src/lib/core`, and rebuild the calculator UI on top of it — so `docker compose up` yields a working, offline-capable calculator.

**Architecture:** One Next.js (App Router) app, TypeScript `strict`. The memory engine lives in `src/lib/core` (pure, no I/O, no React) and is the single source of truth for all numbers, imported by both the browser and any future server route. Optional Node backend (Route Handlers) is scaffolded with a health endpoint only; HF import / token estimate / llama bridge are later plans. See [`../ARCHITECTURE.md`](../ARCHITECTURE.md) and [`../FRONTEND-STANDARDS.md`](../FRONTEND-STANDARDS.md).

**Tech Stack:** Next.js (App Router), React, TypeScript, Tailwind CSS, shadcn/ui, Zustand, zod, Vitest + Testing Library, Docker (multi-stage, Next.js standalone).

**Assumptions:**
- Node.js 20+ and npm are available locally; Docker + Docker Compose available for the container tasks.
- The prototype at `prototype/index.html` is the calibration reference; its numeric outputs are the fixtures for the core tests.
- npm is the package manager (matches `AGENTS.md` commands). If you prefer pnpm, substitute consistently.
- Work happens at the repo root `/home/ixiri/Documents/GitHub/vramculus`. The Next.js app is created in-place (root), not a subfolder, so `src/` and `docs/` are siblings.
- This plan covers the **foundation only** (scaffold → core → calculator → docker). The HF importer (R25), token estimate (R14), and llama bridge (R27) are explicitly out of scope here and get their own plans.

---

## Calibration fixtures (reference for core tests)

From `prototype/index.html`, the model `instMem()` produces these. Use them as the golden numbers (values in MiB unless noted). `kvQuantFactor = { f16:1.0, q8_0:0.55, q4_0:0.28 }`.

`Gemma 4 26B-A4B (MoE, SWA)`: `kvRate=0.0184`, `base=2200`, `mmproj=1297`, quant `Q4_K_XL=14000`, `vision=true`.

Anchor case — agentic instance, 8 slots × 262144 ctx, kv `q4_0`, vision on, prompt cache off:
- `weights = 14000`
- `mmproj = 1297`
- `totalTokens = 8 × 262144 = 2097152`
- `kv = 0.0184 × 2097152 × 0.28 = 10804.5...` → assert ≈ `10804.49` (±0.1)
- `compute = base = 2200`
- `kvCompute = kv + 2200 ≈ 13004.49`
- `total = 14000 + 1297 + 13004.49 ≈ 28301.49` (≈ 27.6 GB; matches the PRD appendix "~28 GB" anchor)

A second fixture — `openwebui-title 270M` (`kvRate=0.004`, `base=120`, `Q8_0=280`, `vision=false`), 2 slots × 4096 ctx, kv `f16`, no vision:
- `weights=280`, `mmproj=0`, `totalTokens=8192`, `kv=0.004×8192×1.0=32.768`, `compute=120`, `total=280+0+152.768=432.768`.

---

## Task 0: Scaffold the Next.js app

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.mjs`, `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/globals.css`, `.gitignore` (merge), `.dockerignore`
- Create: `tailwind.config.ts`, `postcss.config.mjs`

**Acceptance Criteria:**
- [ ] `npm run dev` starts Next.js on `:3000` and serves a placeholder page.
- [ ] `tsconfig.json` has `"strict": true` and path alias `@/*` → `src/*`.
- [ ] `next.config.mjs` sets `output: "standalone"`.
- [ ] Tailwind compiles; `globals.css` defines the prototype's design tokens as CSS variables (see FRONTEND-STANDARDS "Styling & Design Tokens").
- [ ] No changes to `prototype/` or `specs/`.

**Step 1:** Scaffold with the official tool (non-interactive):
```bash
npx create-next-app@latest . --typescript --tailwind --app --src-dir --import-alias "@/*" --no-eslint --use-npm
```
Expected: project files created in place. If it refuses because the directory is non-empty, scaffold into a temp dir and copy the generated files in, preserving `prototype/`, `specs/`, `docs/`, `README.md`, `AGENTS.md`.

**Step 2:** Add `output: "standalone"` to `next.config.mjs`.

**Step 3:** Replace the token block in `src/app/globals.css` with the palette from FRONTEND-STANDARDS (`--bg`, `--panel`, `--accent`, `--good`, `--warn`, `--bad`, `--mono`, etc.) and wire them into the Tailwind theme in `tailwind.config.ts`.

**Step 4:** Run `npm run dev`, confirm `http://localhost:3000` renders. Stop the server.

**Step 5: Commit**
```bash
git add -A && git commit -m "chore: scaffold Next.js app with Tailwind and design tokens"
```

---

## Task 1: Testing + linting + boundaries setup

**Files:**
- Create: `vitest.config.ts`, `src/test/setup.ts`
- Modify: `package.json` (scripts: `test`, `lint`), `.eslintrc` or `eslint.config.mjs`
- Create: ESLint import-boundary rules

**Acceptance Criteria:**
- [ ] `npm test` runs Vitest and reports "no tests" (or a trivial passing test) without error.
- [ ] Testing Library + jsdom configured for component tests.
- [ ] ESLint forbids `src/lib/core` importing from `react`, `next`, `node:*`, or `src/server` (use `no-restricted-imports` or `eslint-plugin-boundaries`).
- [ ] ESLint forbids `src/components` and `src/app/(ui)` importing from `src/server`.
- [ ] `npm run lint` passes on the scaffold.

**Step 1:** Install dev deps:
```bash
npm i -D vitest @vitest/coverage-v8 @testing-library/react @testing-library/jest-dom jsdom eslint eslint-config-next
```
**Step 2:** Write `vitest.config.ts` with `environment: "jsdom"`, `setupFiles: ["src/test/setup.ts"]`, alias `@` → `src`.
**Step 3:** Add a trivial `src/lib/core/index.test.ts` asserting `true`, run `npm test`, expect PASS.
**Step 4:** Configure ESLint boundary rules; add a deliberately-illegal import in a scratch file, run `npm run lint`, confirm it errors, then remove the scratch file.
**Step 5: Commit**
```bash
git add -A && git commit -m "chore: add Vitest, Testing Library, and import-boundary lint rules"
```

---

## Task 2: Dockerize (get it running in a container early)

**Files:**
- Create: `Dockerfile`, `docker-compose.yml`, `.dockerignore`

**Acceptance Criteria:**
- [ ] `docker compose up --build` builds and serves the app at `http://localhost:3000`.
- [ ] Image uses a multi-stage build and Next.js standalone output; runtime stage runs as a non-root user.
- [ ] A named volume is mounted at `/data` and `CACHE_DIR=/data` is set in the environment.
- [ ] `.dockerignore` excludes `node_modules`, `.next`, `.git`, `prototype`, `docs`.
- [ ] Container responds 200 on `/`.

**Step 1:** Write `Dockerfile`:
```dockerfile
# 1. deps
FROM node:20-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# 2. build
FROM node:20-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# 3. runtime
FROM node:20-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV CACHE_DIR=/data
RUN addgroup -g 1001 nodejs && adduser -u 1001 -G nodejs -S nextjs \
    && mkdir -p /data && chown nextjs:nodejs /data
COPY --from=build /app/public ./public
COPY --from=build --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=build --chown=nextjs:nodejs /app/.next/static ./.next/static
USER nextjs
EXPOSE 3000
CMD ["node", "server.js"]
```
**Step 2:** Write `docker-compose.yml`:
```yaml
services:
  web:
    build: .
    ports: ["3000:3000"]
    environment:
      - CACHE_DIR=/data
    volumes:
      - vramculus-cache:/data
volumes:
  vramculus-cache:
```
**Step 3:** Run `docker compose up --build`; confirm the page loads; `curl -s -o /dev/null -w "%{http_code}" localhost:3000` returns `200`. Stop with `docker compose down`.
**Step 4: Commit**
```bash
git add Dockerfile docker-compose.yml .dockerignore && git commit -m "chore: add multi-stage Dockerfile and compose with cache volume"
```

---

## Task 3: Core types and zod schema

**Files:**
- Create: `src/lib/core/types.ts`, `src/lib/core/schema.ts`, `src/lib/core/index.ts`
- Test: `src/lib/core/schema.test.ts`

**Acceptance Criteria:**
- [ ] `ModelEntry`, `InstanceConfig`, `Setup`, `HardwareTier`, `Quant` types match ARCHITECTURE "Data Model".
- [ ] `setupSchema` (zod) validates a valid `Setup` and rejects: negative budget, unknown `kvType`, missing `modelId`.
- [ ] `parseSetup(json): { ok: true, setup } | { ok: false, error }` round-trips a valid object and returns an error (never throws) for invalid input.
- [ ] No import of `react`, `next`, `node:*`, or `src/server`.

**Step 1 (test):** Write `schema.test.ts`: a valid `Setup` parses; a `Setup` with `budgetMiB: -1` fails; a bad `kvType` fails; round-trip `parseSetup(JSON.parse(JSON.stringify(setup)))` deep-equals the original.
**Step 2:** Run `npm test src/lib/core/schema.test.ts` → FAIL.
**Step 3:** Implement `types.ts` + `schema.ts` (zod) + `parseSetup`; export from `index.ts`.
**Step 4:** Run the test → PASS.
**Step 5: Commit** `git commit -am "feat(core): add types and zod schema for Setup/ModelEntry"`

---

## Task 4: Memory model (TDD against calibration anchors)

**Files:**
- Create: `src/lib/core/memory.ts`
- Test: `src/lib/core/memory.test.ts`
- Create: `src/lib/core/catalogue.json` (seed with the prototype's seven models)

**Acceptance Criteria:**
- [ ] `computeInstance(instance, model)` returns `{ weights, mmproj, kvCompute, total }` where each numeric field is `{ value: number, exact: boolean }` (weights `exact: true`, kvCompute `exact: false`).
- [ ] Gemma anchor (8×262144, q4_0, vision on, cache off) yields `total.value ≈ 28301.49` (±0.5).
- [ ] Title-model fixture yields `total.value ≈ 432.768` (±0.1).
- [ ] A disabled instance contributes `total.value === 0`.
- [ ] `computeSetup(setup, catalogue)` returns per-instance rows, `usedMiB`, `freeMiB` (negative when over budget), and `overBudget: boolean`.
- [ ] Catalogue JSON includes all seven prototype models with their exact quant sizes, `kvRate`, `base`, `mmproj`, `vision`, plus `arch`, `params`, `activeParams`.

**Step 1 (test):** Encode both calibration fixtures and the over-budget case from the [fixtures section](#calibration-fixtures-reference-for-core-tests) as assertions.
**Step 2:** Run `npm test src/lib/core/memory.test.ts` → FAIL.
**Step 3:** Port `instMem()` into `computeInstance`; add `computeSetup`; fill `catalogue.json` from the prototype's `MODELS`.
**Step 4:** Run the tests → PASS. Confirm the anchor matches the PRD appendix.
**Step 5: Commit** `git commit -am "feat(core): port calibrated memory model with anchor tests"`

---

## Task 5: Flag generation (R8/R23)

**Files:**
- Create: `src/lib/core/flags.ts`
- Test: `src/lib/core/flags.test.ts`

**Acceptance Criteria:**
- [ ] `generateLlamaFlags(instance, model)` returns a string containing `--parallel <slots>`, `--ctx-size <slots*ctx>`, `--cache-type-k/--cache-type-v <kvType>` only when `kvType !== "f16"`, `--mmproj` only when vision+model.vision, `--cache-ram 0` only when `promptCache` is false.
- [ ] Thinking on emits `--chat-template-kwargs {"enable_thinking":true}`; thinking off emits the disabled form. (R23)
- [ ] Matches the prototype's `updateOutput()` output for the default agentic instance.
- [ ] `generateForBackend(setup)` returns one invocation per enabled instance (R20).

**Steps:** test (assert exact flag substrings for the default instance and both thinking states) → FAIL → implement (port `updateOutput`) → PASS → commit `feat(core): generate llama-server flags including thinking toggle`.

---

## Task 6: Warnings engine (R11)

**Files:**
- Create: `src/lib/core/warnings.ts`
- Test: `src/lib/core/warnings.test.ts`

**Acceptance Criteria:**
- [ ] `warnings(setup, catalogue)` returns `Warning[]` of `{ id, severity, message, fix }`.
- [ ] Over-budget setup yields a warning with `id: "over-budget"`.
- [ ] 8×262144 + prompt cache on yields `id: "prompt-cache-crash"` with the `--cache-ram 0` fix.
- [ ] f16 KV at ≥262144 ctx with ≥6 slots yields `id: "f16-kv-oom"` suggesting q4_0.
- [ ] A within-budget, safe setup yields `[]`.

**Steps:** test → FAIL → port the prototype's `warn_push` rules as data-driven rules → PASS → commit `feat(core): warnings engine ported from prototype findings`.

---

## Task 7: Setup store and presets

**Files:**
- Create: `src/hooks/useSetup.ts` (Zustand), `src/lib/core/presets.ts`
- Test: `src/lib/core/presets.test.ts`, `src/hooks/useSetup.test.ts`

**Acceptance Criteria:**
- [ ] `presets` exports the prototype's named `Setup` factories ("Current frame", "Agentic 8×256K", etc.).
- [ ] Store actions: `setBudget`, `addInstance`, `removeInstance`, `updateInstance`, `loadPreset`, `importSetup`, `reset`.
- [ ] `updateInstance` resetting `modelId` clears an incompatible quant and disables vision when the model lacks it (port prototype behavior).
- [ ] `importSetup` validates via `parseSetup` and rejects invalid input without mutating state.
- [ ] No derived numbers stored in state.

**Steps:** test → FAIL → implement → PASS → commit `feat(ui): setup store and presets`.

---

## Task 8: Calculator components

**Files:**
- Create: `src/components/calculator/{BudgetInput,PresetBar,InstanceCard,BudgetBar,Breakdown,Summary,WarningList,FlagOutput}.tsx`
- Create: `src/components/ui/*` (shadcn primitives: button, select, input, switch, tooltip, dialog, sonner/toast)
- Modify: `src/app/page.tsx`
- Test: `src/components/calculator/BudgetBar.test.tsx`, `Breakdown.test.tsx`, `WarningList.test.tsx`

**Acceptance Criteria:**
- [ ] `page.tsx` renders the two-pane calculator (controls left, live preview right), stacking on mobile.
- [ ] Components read computed values from `lib/core` (via the store) — **no math in any `.tsx`** (FRONTEND-STANDARDS golden rule).
- [ ] `BudgetBar` shows per-instance segments + free/over scaled to budget; over-budget shows red and "OVER by X GB".
- [ ] `Breakdown` shows weights/mmproj/KV+compute/total and marks KV+compute as estimated (from the `exact` flag).
- [ ] `FlagOutput` copies the agentic instance's flags to clipboard.
- [ ] Changing any control updates the bar, table, warnings, and flags live.
- [ ] Tests assert rendered values come from `lib/core` outputs (not hardcoded).

**Steps:** Initialize shadcn (`npx shadcn@latest init` then add the listed primitives) → write component tests for the three listed → FAIL → build components wired to the store → PASS → manual check at `npm run dev` → commit `feat(ui): calculator components on lib/core`.

---

## Task 9: Health endpoint + graceful degradation + offline guard

**Files:**
- Create: `src/app/api/health/route.ts`, `src/server/features.ts`, `src/hooks/useServerFeatures.ts`
- Test: `src/app/api/health/route.test.ts`, `src/components/calculator/offline.test.tsx`

**Acceptance Criteria:**
- [ ] `GET /api/health` returns `{ ok: true, features: { hfImport: false, tokenEstimate: false, llamaBridge: false } }` (all false until their plans land).
- [ ] `useServerFeatures` probes health once; server-only controls render disabled with a Tooltip when their feature is false.
- [ ] Offline smoke test: rendering the calculator with `fetch` stubbed to reject still computes and shows results (guards R9).
- [ ] No core render path awaits a server call.

**Steps:** test → FAIL → implement → PASS → commit `feat: health endpoint and offline-safe server-feature gating`.

---

## Task 10: Share link + JSON export/import (R10/R19)

**Files:**
- Create: `src/lib/client/url-state.ts`, `src/components/calculator/ShareImportControls.tsx`
- Test: `src/lib/client/url-state.test.ts`

**Acceptance Criteria:**
- [ ] `encodeSetup(setup)` → base64url hash string; `decodeSetup(hash)` → `Setup`; round-trip is exact (R10).
- [ ] On mount, a present `#s=` hash loads and validates via `parseSetup`; invalid hash falls back to defaults with a toast.
- [ ] Export downloads pretty-printed `Setup` JSON; import (paste or upload) restores it exactly (R19 acceptance).
- [ ] URL hash and exported file use the same serializer.

**Steps:** test the round-trip and an invalid-hash case → FAIL → implement (compress + base64url; reuse `parseSetup`) → PASS → commit `feat: shareable URL state and JSON export/import`.

---

## Task 11: Verify, document, finalize

**Acceptance Criteria:**
- [ ] `npm test` all green; `npm run lint` clean; `npm run build` succeeds with standalone output.
- [ ] `docker compose up --build` serves the working calculator at `:3000`; calculator functions with no network after load.
- [ ] `README.md` "Run with Docker" steps verified accurate.
- [ ] The Gemma anchor in the running app reads ≈ 27.6 GB total, matching the PRD appendix.

**Steps:**
```bash
npm test && npm run lint && npm run build
docker compose up --build -d && curl -s -o /dev/null -w "%{http_code}" localhost:3000 && docker compose down
```
Then commit any doc fixes: `git commit -am "docs: verify foundation run instructions"`.

---

## Out of scope (separate later plans)

- **Hugging Face metadata import (R25):** `src/server/hf.ts` + `/api/hf/import` + `HfImportDialog`, filesystem cache, arch-tag derivation.
- **Token-speed estimate (R14/R26):** `lib/core/estimate.ts` roofline + `/api/estimate/tokens` + hardware-tier table.
- **llama.cpp bridge — read (R27a):** `/api/llama/props` proxy + actual-vs-estimate panel.
- **llama.cpp bridge — apply (R27b):** safety-gated, env-flagged, security-reviewed; its own dedicated plan.
- **Community catalogue PR flow (R12):** `/api/catalogue` merge + contribution docs.

---

## Execution Handoff

Plan saved to `docs/plans/2026-06-19-vramculus-nextjs-foundation.md`. Choose execution:

1. **Subagent-Driven (this session)** — fresh subagent per task, review between tasks (REQUIRED SUB-SKILL: superpowers:subagent-driven-development).
2. **Parallel Subagent-Driven (this session)** — concurrent subagents for independent tasks; note Tasks 3–6 (core) and Task 8 (UI) have ordering constraints (REQUIRED SUB-SKILL: superpowers:dispatching-parallel-agents).
3. **Parallel Session (separate)** — new session in a worktree (REQUIRED SUB-SKILL: superpowers:executing-plans).
