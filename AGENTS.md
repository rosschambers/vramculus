# vramculus — Agent Guide

Instructions for AI agents working in this repository. Read this first.

## What this is

vramculus is a browser tool that predicts whether a local-LLM setup fits in memory before the user downloads anything. Product spec: [`specs/00-vramculus-mvp/prd.md`](specs/00-vramculus-mvp/prd.md).

The repo is mid-migration: a working single-file prototype (`prototype/index.html`) is becoming a **Next.js full-stack TypeScript app**. The target architecture is documented and authoritative even where the code does not exist yet.

## Read before you touch code

| Document | When |
| --- | --- |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Always. System design, layering, the calculation engine, backend capabilities, deployment. |
| [`docs/FRONTEND-STANDARDS.md`](docs/FRONTEND-STANDARDS.md) | Any UI work. React/Next.js conventions, state, styling. |
| [`specs/00-vramculus-mvp/prd.md`](specs/00-vramculus-mvp/prd.md) | Understanding *why*. Requirements are referenced as R1–R27. |
| [`docs/plans/`](docs/plans/) | The build sequence. Start with the foundation plan. |

## Non-negotiable rules

<HARD-GATE>
1. **The UI never does math.** Every memory number, flag, warning, and estimate comes from `src/lib/core`. No formulas in `.tsx` files. See FRONTEND-STANDARDS "The Golden Rule".
2. **`lib/core` is pure.** No `fetch`, `fs`, `node:*`, React, or env access. I/O lives in `src/server`. Side-effecting code never enters core.
3. **The calculator works offline.** No core render path may block on or break because of a backend call. Server features are additive and degrade gracefully (PRD R9).
4. **Dependencies flow inward.** `core ← server ← api ← ui`. UI never imports `src/server` or `node:*`. Violations fail CI.
5. **Memory model is calibrated truth.** The KV/compute coefficients are anchored to real measurements (PRD appendix). Changing them that breaks a calibration test is a release blocker.
6. **Read-only by default for live systems.** The llama.cpp bridge (R27) ships read-first. The "apply" path is off unless explicitly enabled and is a separate, security-reviewed change.
</HARD-GATE>

## Architecture in one paragraph

One Next.js app. `src/lib/core` holds the pure memory-model engine (ported from the prototype's `instMem`/`MODELS`/flag logic) and is imported by both the browser and the server, so they never disagree. The browser runs the calculator entirely client-side. Next.js Route Handlers (`src/app/api/*`) are an *optional* Node backend for server-only features: Hugging Face metadata import (R25), token-speed estimation (R14/R26), the llama.cpp bridge (R27), and the community catalogue. A filesystem cache (docker volume `/data`) backs the server tier.

## Conventions

- **Language:** TypeScript everywhere, `strict: true`.
- **No abbreviations** in identifiers or prose (write `context`, not `ctx`) — except where mirroring a real llama.cpp flag (`--ctx-size`). Normalize the prototype's terse names during the port.
- **Units:** compute in **MiB**; format to GB only at the display edge.
- **Validation:** zod schemas live in `lib/core` and are shared by API and UI. Never redefine a shape.
- **Files:** `kebab-case.ts`; React components `PascalCase.tsx`.
- **Commits:** conventional commits — `feat:`, `fix:`, `docs:`, `chore:`, `test:`.

## Workflow expectations

- **Tests first.** Core logic is built test-driven; the prototype's known outputs are the calibration fixtures. A model change without a passing calibration test does not land.
- **Plans before code.** Multi-step work follows a plan in `docs/plans/`. Execute tasks in order; do not skip ahead.
- **Verify before claiming done.** Run the build and the relevant tests; cite the output. No "should work".
- **Keep it lazy.** Prefer the standard library and Next.js/Tailwind/shadcn primitives over new dependencies. The budget bar is flex divs, not a charting library. Don't add a database when a JSON file on a volume suffices.

## Commands

> These activate as the Next.js app is scaffolded (foundation plan). Until then, the prototype is served statically.

| Command | Purpose |
| --- | --- |
| `python3 -m http.server 8421` (in `prototype/`) | Serve the current prototype |
| `npm install` | Install dependencies (after scaffold) |
| `npm run dev` | Next.js dev server |
| `npm test` | Vitest (core + server + UI) |
| `npm run build` | Production build (`output: standalone`) |
| `docker compose up` | Run the full app + cache volume |

## Scope guardrails (from the PRD non-goals)

- **Not a downloader.** We fetch Hugging Face *metadata* only — never weights.
- **Not auto-detecting hardware** in v1 (manual entry / presets / tiers). System-aware detection is R26, later.
- **Not a config deployer** in v1. The llama.cpp apply path (R27) is later and safety-gated.
- **Not multi-GPU tensor-parallel** modeling in v1. Single memory pool.
- **Speed estimates are directional only** and always labeled approximate — never presented as a benchmark.

When a request pushes past these, flag it against the PRD rather than silently implementing it.
