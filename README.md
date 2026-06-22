# vramculus

**Will your local-LLM setup actually fit in memory?** A zero-install browser tool that models the real memory budget of a local inference box — across models, quants, parallel slots, context length, and KV-cache settings — *before* you download 25 GB and watch it OOM.

It accounts for the things that actually blow your budget and aren't obvious:

- **Weights** (exact, per quant)
- **KV cache** (per slot × context × KV-quant; sub-linear for sliding-window / linear-attention models)
- **Compute buffers**, **mmproj** (vision), and the **prompt cache**
- **MoE vs dense** (active params), **per-slot context division**, and the difference between *load-time OOM* and *request-time crash*

## Status

Migrating from a single-file prototype to a **Next.js full-stack TypeScript app**. The working prototype still lives in [`prototype/index.html`](prototype/index.html) — open it in a browser, or serve it:

```bash
cd prototype && python3 -m http.server 8421
# http://localhost:8421/
```

The product plan is in [`specs/00-vramculus-mvp/prd.md`](specs/00-vramculus-mvp/prd.md). The target architecture and build sequence are documented (see below).

## Architecture

One Next.js app. The memory-model engine (`src/lib/core`) is pure TypeScript shared by browser and server, so the offline calculator and any server feature never disagree. The browser runs the calculator entirely client-side; optional Node.js Route Handlers (`src/app/api/*`) add server-only features — Hugging Face metadata import, token-speed estimation, the llama.cpp bridge, and the community catalogue — backed by a filesystem cache. The calculator works with the backend down.

| Document | Purpose |
| --- | --- |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | System design, layering, the calculation engine, backend capabilities, deployment. |
| [`docs/FRONTEND-STANDARDS.md`](docs/FRONTEND-STANDARDS.md) | React/Next.js conventions, state, styling. |
| [`AGENTS.md`](AGENTS.md) | Rules for working in this repo. |
| [`docs/plans/`](docs/plans/) | The build sequence (start with the foundation plan). |

## Run with Docker

> Activates once the Next.js app is scaffolded (see the foundation plan).

```bash
docker compose up
# http://localhost:8462/
```

Single container (Next.js standalone) plus a named volume at `/data` for the metadata cache. The app listens on port **8462** (dev and production).

## What works today

- Set a memory budget; stack multiple model instances against it.
- Per instance: model, quant, slots, context/slot, KV type, vision, prompt cache.
- Live stacked-bar + table breakdown (weights / mmproj / KV+compute / total vs free).
- Built-in model catalogue with real weight sizes.
- Presets, add/remove instances, and copyable `llama-server` flags.

## Honesty note

**Weights are exact file sizes.** **KV + compute is an estimate** calibrated to real measurements (see the PRD appendix). Sliding-window (Gemma) and linear-attention (Qwen3.6) models grow KV sub-linearly with context, which is why long context is feasible at all. A future version will derive exact KV from GGUF metadata.

## Roadmap (see PRD)

Generalize presets → expand catalogue → URL-shareable configs → warnings engine → community model catalogue (PR-able JSON) → backend toggle → rough tok/s estimate → GGUF-metadata-exact KV → auto-fit suggestions.

## License

MIT (proposed).
