# vramculus Architecture Guide

> **For AI Agents:** This document is the authoritative source for architectural decisions. Follow these patterns strictly when modifying or extending the codebase. When something here conflicts with code you find, the document wins until the document is updated.

> **Status:** Foundation design (pre-implementation). The current codebase is the single-file prototype in `prototype/index.html`. This document describes the target Next.js architecture the prototype is migrating into. See `docs/plans/2026-06-19-vramculus-nextjs-foundation.md` for the build sequence.

## Table of Contents

**Core architecture:**
1. [System Overview](#system-overview)
2. [Layered Architecture](#layered-architecture)
3. [Dependency Rules](#dependency-rules)
4. [The Calculation Engine (`lib/core`)](#the-calculation-engine-libcore)

**Data:**
5. [Data Model](#data-model) — catalogue, instance config, export schema
6. [Catalogue Pipeline](#catalogue-pipeline)

**Backend capabilities (Route Handlers):**
7. [Hugging Face Import](#hugging-face-import-r25)
8. [Token-Speed Estimation](#token-speed-estimation-r14r26)
9. [llama.cpp Bridge](#llamacpp-bridge-r27)
10. [Caching](#caching)
11. [API Conventions](#api-conventions)

**Frontend contract:**
12. [State & Share Links](#state--share-links-r10)
13. [Offline Mode](#offline-mode-r9)

**Operations:**
14. [Error Handling](#error-handling)
15. [Configuration](#configuration)
16. [Deployment (Docker)](#deployment-docker)
17. [Testing](#testing)
18. [Naming Conventions](#naming-conventions)

---

## System Overview

vramculus is a browser tool that predicts whether a local-LLM setup will fit in memory before the user downloads anything. The product requirements live in [`specs/00-vramculus-mvp/prd.md`](../specs/00-vramculus-mvp/prd.md).

The system is **one Next.js (App Router) application** written in TypeScript. It has two faces:

1. **A static, offline-capable calculator** — the heart of the product (PRD **R9**). All memory math runs client-side in the browser using the shared engine. It needs no network and no backend once loaded.
2. **An optional backend tier** — Next.js Route Handlers (`src/app/api/*`) running on Node.js. These power the *server-only* features that a browser cannot do alone: fetching Hugging Face metadata, caching a community catalogue, estimating token throughput, and talking to a running `llama-server`.

```
┌──────────────────────────────────────────────────────────────┐
│  Browser                                                       │
│  ┌────────────────────────────┐                               │
│  │  React UI (Tailwind +       │   imports (no network)        │
│  │  shadcn/ui)                 │ ───────────────┐              │
│  └────────────────────────────┘                ▼              │
│                                     ┌────────────────────────┐ │
│                                     │  lib/core (pure TS)    │ │
│                                     │  memory model, KV math,│ │
│                                     │  flag gen, schemas     │ │
│                                     └────────────────────────┘ │
│             │ fetch (only for server-only features)            │
└─────────────┼──────────────────────────────────────────────── ┘
              ▼
┌──────────────────────────────────────────────────────────────┐
│  Next.js Route Handlers (Node.js)                              │
│   /api/catalogue       merge built-in + community catalogue   │
│   /api/hf/import       Hugging Face GGUF metadata proxy       │
│   /api/estimate/tokens roofline token-speed estimate          │
│   /api/llama/*         read llama-server state; gated apply   │
│            │  imports lib/core (same engine)                  │
│            ▼                                                   │
│   filesystem cache  (docker volume: /data)                    │
└──────────────────────────────────────────────────────────────┘
```

**The defining constraint:** the calculator must keep working with the backend completely unreachable. Every server feature degrades gracefully — a disabled button with a tooltip, never a broken page.

---

## Layered Architecture

vramculus borrows the murmur8 "onion" discipline — **dependencies flow inward only** — scaled down to a single app. There is no separate Domain/Infrastructure project; the layering is enforced by directory boundaries and lint rules instead of project references.

```
┌─────────────────────────────────────────────┐
│  Presentation — UI       (src/app, src/components, src/hooks)
│  Presentation — API      (src/app/api/**/route.ts)
├─────────────────────────────────────────────┤
│  Application — services  (src/server/**)     │  HF importer, catalogue
│                                              │  merger, cache, llama client,
│                                              │  estimator
├─────────────────────────────────────────────┤
│  Core / Domain           (src/lib/core/**)   │  pure functions, types,
│                                              │  zod schemas. NO I/O.
└─────────────────────────────────────────────┘
         ↑ dependencies flow inward ↑
```

| Layer | Location | Purpose | May import |
| --- | --- | --- | --- |
| **Core** | `src/lib/core/` | The memory model, KV math, flag generation, warnings, all shared types and zod schemas. Pure, deterministic, no I/O, no React, no Node APIs. | nothing (except zod) |
| **Application (server)** | `src/server/` | Side-effecting services that run only on the server: Hugging Face client, catalogue merge, disk cache, llama-server client, token estimator. | core |
| **Presentation — API** | `src/app/api/**/route.ts` | Thin HTTP translators. Validate input (zod), call a server service or the core, shape the response. No business logic. | core, server |
| **Presentation — UI** | `src/app/`, `src/components/`, `src/hooks/` | React components, hooks, URL-state. Calls core directly for math; `fetch`es the API only for server features. | core (+ fetch to API) |

### Key principles

1. **Core is the center.** All numbers — weights, KV, compute, totals, flags, warnings — are produced by `lib/core`. It is the single source of truth. Both the browser and the server import it, so the offline calculator and any server endpoint can never disagree.
2. **Core has no I/O.** No `fetch`, no `fs`, no `process.env`, no React. If a function needs the network or disk, it belongs in `src/server`, not `lib/core`.
3. **The UI never reimplements math.** A component must not compute KV size inline; it calls `lib/core`. Drift between "what the bar shows" and "what the flags say" is the bug class this prevents.
4. **API handlers are thin.** Parse and validate the request, delegate, return. Anything longer than ~30 lines of logic belongs in a `src/server` service.
5. **Server is optional.** No UI render path may throw because the backend is down. Server-backed features are feature-flagged at runtime by probing `/api/health`.

---

## Dependency Rules

Allowed import directions (enforced by ESLint `no-restricted-imports` / `eslint-plugin-boundaries`):

```
lib/core      →  (nothing but zod)
src/server    →  lib/core
app/api/*     →  src/server, lib/core
app, components, hooks  →  lib/core, (fetch) app/api
```

Forbidden:
- `lib/core` importing from `src/server`, `src/app`, `react`, `next`, `fs`, or `node:*`.
- `src/components` importing from `src/server` (would pull Node code into the bundle).
- Any UI file importing `node:fs` or the Hugging Face client directly — go through `/api`.

A violation of these rules is an architecture bug, not a style nit. CI fails on it.

---

## The Calculation Engine (`lib/core`)

This is the prototype's `instMem()` / `MODELS` / `KVQ` / flag logic, extracted into a pure, tested TypeScript module. It is the most important code in the repo.

**Files:**

```
src/lib/core/
├── types.ts          # ModelEntry, Quant, InstanceConfig, Setup, HardwareTier
├── schema.ts         # zod schemas for catalogue + export JSON (R19)
├── memory.ts         # computeInstance, computeSetup
├── flags.ts          # generateLlamaFlags, generateForBackend (R8/R20/R23)
├── warnings.ts       # warning rules engine (R11)
├── estimate.ts       # tokens-per-second roofline model (R14) — pure part
└── index.ts          # public surface
```

### Memory model

Ported verbatim from the prototype's calibrated model, then made typed and total:

```
weights      = model.quants[quant]                     // exact, real file size (MiB)
mmproj       = (vision && model.vision) ? model.mmproj : 0
totalTokens  = slots × ctxPerSlot
kv           = model.kvRate × totalTokens × kvQuantFactor[kvType]
compute      = model.base
kvCompute    = kv + compute
total        = weights + mmproj + kvCompute
```

`kvQuantFactor = { f16: 1.0, q8_0: 0.55, q4_0: 0.28 }`. `kvRate` is per-architecture and *lower* for sliding-window (Gemma) and linear-attention (Qwen3.6) models because their real KV grows sub-linearly with context — this is why long context is feasible and must be preserved (PRD **R6**, appendix).

**Honesty labeling (R6) is a data property, not UI text:** every returned figure carries `{ value, exact: boolean }`. Weights are `exact: true`; KV+compute is `exact: false`. The UI renders the distinction from this flag — it never decides on its own which numbers are estimates.

### Flag generation (R8 / R20 / R23)

`generateLlamaFlags(instance, model)` returns the `llama-server` invocation: `--parallel`, total `--ctx-size`, `--cache-type-k/v` when not f16, `--mmproj` when vision, `--cache-ram 0` when prompt cache is off, sampler defaults, and the **thinking flags** (R23): the toggle emits the thinking-enabled vs disabled form (`--chat-template-kwargs {"enable_thinking":...}` or `--reasoning on/off` + `--reasoning-budget`). `generateForBackend(setup, backend)` produces the whole-setup export (R20) for llama.cpp / Ollama / vLLM (R13).

### Warnings engine (R11)

Pure function `warnings(setup, budget) → Warning[]`. Each rule is `{ id, severity, message, fix }`. Seeded from the prototype's real findings:
- over budget → will fail to load;
- f16 KV at ≥256K context with ≥6 slots → likely OOM, suggest q4_0;
- 8×256K with prompt cache on → 2nd-request crash, suggest `--cache-ram 0` or fewer slots;
- thinking-on + tool-calls on a known-unstable build → suggest the stable `enable_thinking` form.

Rules are data-driven so the community can extend them.

**Acceptance:** `lib/core` has zero imports from `react`, `next`, `node:*`, or `src/server`; 100% of the prototype's numeric outputs are reproduced by unit tests within rounding.

---

## Data Model

### Catalogue (`ModelEntry`)

Extends the prototype's `MODELS` map with the metadata the PRD needs (R2, R22):

```ts
type ModelEntry = {
  id: string;                 // stable slug, e.g. "gemma-4-26b-a4b"
  displayName: string;
  quants: Record<string, number>;   // quant name → weight size in MiB (EXACT)
  mmproj: number;             // vision projector size in MiB (0 if none)
  vision: boolean;
  arch: "dense" | "moe" | "swa" | "linear";  // drives KV + estimate
  kvRate: number;             // MiB per token at f16, per-arch coefficient
  base: number;               // compute buffer baseline (MiB)
  params: number;             // total params (billions)
  activeParams: number;       // active params (= params for dense; subset for MoE) (R22)
  source?: "builtin" | "community" | "hf";  // provenance
};
```

### Instance config & setup (`InstanceConfig`, `Setup`)

```ts
type InstanceConfig = {
  name: string; modelId: string; quant: string;
  slots: number; ctxPerSlot: number;
  kvType: "f16" | "q8_0" | "q4_0";
  vision: boolean; promptCache: boolean;
  thinking: boolean;          // R23
  enabled: boolean;
};

type Setup = {
  version: 1;                 // schema version for migration
  budgetMiB: number;
  hardwareTier?: HardwareTier;  // R21
  instances: InstanceConfig[];
};
```

`Setup` **is** the canonical export/import JSON (R19) and the thing encoded into the share URL (R10). One schema, three transports: live state, URL hash, downloaded file. Validated by `schema.ts` on import. Round-trip is a hard acceptance criterion (PRD R19 acceptance).

---

## Catalogue Pipeline

Three sources merge into the catalogue the UI sees, in increasing precedence:

1. **Built-in** — `src/lib/core/catalogue.json`, shipped in the bundle. Guarantees the offline calculator always has models (the prototype's seven, generalized). Pure data, importable by core.
2. **Community** — a JSON the community PRs to (R12). Served by `/api/catalogue`, merged over built-in by `id`.
3. **Hugging Face imports** — per-user, added at runtime via `/api/hf/import` (R25), cached on disk and merged last.

`/api/catalogue` returns built-in ∪ community. The browser merges HF imports it has requested. Offline, only built-in is available — which is fine; the calculator still works.

---

## Hugging Face Import (R25)

**Endpoint:** `GET /api/hf/import?repo=<owner>/<name>`

**Flow:**
1. Validate `repo` (zod, `owner/name` shape).
2. Check the disk cache (`/data/hf/<owner>__<name>.json`); return it if fresh (TTL, default 24h).
3. Otherwise call the Hugging Face Hub API: list files, select `*.gguf`, read each file's **real size** and quant label from the filename, read `config.json` / GGUF metadata for arch hints (params, layers, MoE active params, attention type).
4. Map into a `ModelEntry` (`source: "hf"`), derive the `arch` tag and `kvRate` from attention type.
5. Write to cache, return.

**Hard boundaries (non-goals stand):** read-only metadata; **never** download, host, or proxy the weight files. We fetch sizes and config, not tensors. No auth required for public repos; an optional `HF_TOKEN` env var raises rate limits and allows gated repos the user already has access to.

**Acceptance:** given a valid public GGUF repo, the response contains one entry whose `quants` map has each quant's true file size and a non-null `arch` tag that drives the KV estimate.

---

## Token-Speed Estimation (R14/R26)

**Directional only.** This number is a credibility risk and is labeled approximate everywhere it appears (PRD non-goal P2, R14).

The pure part lives in `lib/core/estimate.ts`; the hardware-tier table and any system-aware refinement live server-side (`/api/estimate/tokens`) so the table can update without a redeploy.

**Model (memory-bandwidth roofline):**

```
bytesPerToken ≈ activeParams(billions) × 1e9 × bytesPerWeight(quant)
tokPerSec     ≈ (memoryBandwidthGBps × 1e9 / bytesPerToken) × tierEfficiency
```

- `activeParams` = all params for dense, active-expert params for MoE (R22). This is why a 26B-A4B MoE estimates far faster than a 27B dense.
- `bytesPerWeight` derived from the quant (e.g. q4 ≈ 0.5–0.6 bytes/weight effective).
- `memoryBandwidthGBps` + `tierEfficiency` come from the hardware-tier table (R21): consumer GPU / unified-memory APU / datacenter GPU. R26 later lets the user enter or detect real bandwidth.
- Thinking-enabled instances (R23) skew effective latency up (more output tokens) — a multiplier on time-to-completion, not on raw tok/s.

**Acceptance:** the endpoint returns `{ tokPerSec, tier, approximate: true }`; the UI must render the `approximate` flag. The number must never be presented as a benchmark.

---

## llama.cpp Bridge (R27)

Closes the loop from *plan → reality*. Ships **last and deliberately** because it touches live systems.

**Two capabilities, very different risk:**

1. **Read (safe, ships first):** `GET /api/llama/props?host=<url>` proxies a running `llama-server`'s `/props`, `/slots`, `/health`. The UI shows the box's *actual* running config and memory next to vramculus's estimate, calibrating the model against reality. Read-only; the user supplies a host they own.

2. **Apply (dangerous, ships last, default-off):** push a planned config to a host (rewrite flags / restart instances). **Strongly safety-gated:**
   - off unless `VRAMCULUS_ENABLE_APPLY=true`;
   - explicit per-action confirmation in the UI;
   - read-before-write (show current → show diff → confirm);
   - scoped to hosts the user registers as their own;
   - never silent, every apply logged.

The bridge is documented here as the architecture target; only **Read** is in the foundation plan. **Apply** is a separate, later, security-reviewed plan.

---

## Caching

A small filesystem cache, mounted as a docker volume at `/data`:

```
/data/
├── hf/<owner>__<name>.json     # Hugging Face metadata, TTL'd
└── catalogue/community.json    # last-fetched community catalogue
```

Implemented as a tiny `src/server/cache.ts` (read/write JSON, TTL check). No database in the foundation — filesystem JSON is enough for metadata and is trivial to back up and reason about. SQLite is a later option only if short-link storage (a server-side alternative to URL-hash share links) is added; URL-hash sharing (R10) needs no storage at all.

`CACHE_DIR` is configurable (default `/data`); falls back to `os.tmpdir()` when unset so the app runs outside docker.

---

## API Conventions

- Route Handlers only (`src/app/api/<name>/route.ts`), one resource per folder.
- Validate every input with **zod**; reject with `400` + `{ error, issues }`.
- Success: `200` + typed JSON. Errors: `{ error: string, detail?: unknown }` with the right status.
- Handlers are thin translators — real work lives in `src/server/*`.
- `GET /api/health` returns `{ ok: true, features: {...} }` so the UI can probe which server features are available and enable/disable controls accordingly.
- No secrets in responses. `HF_TOKEN` and host URLs never echo back.

---

## State & Share Links (R10)

- Live calculator state is the `Setup` object held in a React store (see FRONTEND-STANDARDS).
- **Share link:** `Setup` → JSON → compressed → base64url → URL hash (`#s=...`). Hash, not query, so it never hits the server and works on static hosting. On load, if a hash is present, decode and validate with `schema.ts`; on failure, fall back to defaults with a toast.
- **Export/import file (R19):** the same `Setup` JSON, pretty-printed, downloaded as `.json`; import accepts paste or upload, validated by the same schema. URL hash and file are the same canonical object — round-trip must be exact.

---

## Offline Mode (R9)

- The calculator route is statically renderable; with the built-in catalogue it is fully functional with no network.
- On load, the UI probes `/api/health`. If it fails, server features (HF import, token estimate, llama bridge) render disabled with an "available when the backend is running" hint. Core calculator features stay live.
- No core render path may `await` a server call. Server data is additive, fetched lazily, and never blocks first paint.

---

## Error Handling

- **Core** returns values, never throws for ordinary "doesn't fit" cases — over-budget is data (`free < 0`), surfaced as a warning, not an exception.
- **Server services** catch upstream failures (HF down, llama host unreachable) and return typed errors; they fall back to cache where one exists.
- **API** maps service errors to status codes; never leak stack traces to the client.
- **UI** shows inline, non-blocking errors (toasts / disabled states). The page never white-screens because a fetch failed.

---

## Configuration

Environment variables (all optional; sensible defaults so `docker compose up` works with none set):

| Var | Default | Purpose |
| --- | --- | --- |
| `CACHE_DIR` | `/data` | Filesystem cache root |
| `HF_TOKEN` | _(unset)_ | Higher HF rate limits / gated repos |
| `HF_CACHE_TTL_HOURS` | `24` | HF metadata freshness |
| `VRAMCULUS_ENABLE_APPLY` | `false` | Master switch for the llama.cpp **apply** path (R27) |
| `COMMUNITY_CATALOGUE_URL` | _(built-in)_ | Override the community catalogue source |

---

## Deployment (Docker)

Single container, multi-stage build using Next.js **standalone** output.

- **Stage 1 (deps):** install with the locked package manager.
- **Stage 2 (build):** `next build` with `output: "standalone"`.
- **Stage 3 (runtime):** copy `.next/standalone`, `.next/static`, `public`; run as a non-root user; `node server.js`; expose `3000`.

`docker-compose.yml`: the app service plus a named volume mounted at `/data` for the cache. `docker compose up` yields a working calculator on first run; server features activate as they are built. Health check hits `/api/health`.

Static export note: because the calculator is static-capable, a `next build` + static export of just the calculator route can also deploy to GitHub Pages / Cloudflare Pages (PRD open question on hosting) — the docker image is the full-feature deployment, static export is the offline-core deployment.

---

## Testing

- **Core:** unit tests (Vitest) are mandatory and come first (TDD). Cover the memory model against the prototype's known outputs, flag generation, warnings rules, schema round-trip (R19 acceptance), estimate math.
- **Server:** unit-test services with the HF client and llama client mocked; test the cache TTL logic.
- **API:** integration tests hit Route Handlers with mocked services, assert status codes and validation.
- **UI:** component tests for the calculator (bar, breakdown, warnings) and an offline smoke test (renders and computes with `fetch` stubbed to fail).
- A change to the memory model that breaks a calibration-anchor test is a release blocker.

---

## Naming Conventions

- **Files:** `kebab-case.ts`. React components `PascalCase.tsx`.
- **Core functions:** verbs — `computeSetup`, `generateLlamaFlags`, `warnings`.
- **API folders:** the resource — `hf/import`, `estimate/tokens`, `llama/props`.
- **Types:** `PascalCase`; the canonical state object is `Setup`, a single model is `ModelEntry`, one instance is `InstanceConfig`.
- **No abbreviations** in identifiers (`context`, not `ctx`, in new code — except where it mirrors a real llama.cpp flag name like `--ctx-size`). The prototype's terse names are normalized during the port.
- **Memory units:** store and compute in **MiB** (the prototype's unit); format to GB only at the display edge.
