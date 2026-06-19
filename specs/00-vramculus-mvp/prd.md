# vramculus — MVP PRD

> **Status:** Draft v0.1
> **Author:** (you) + assistant
> **Date:** 2026-06-18
> **One-liner:** A browser tool that tells you whether your local-LLM setup will actually fit in memory — across models, quants, parallel slots, context, and KV settings — before you spend hours downloading and crashing.

---

## 1. Problem Statement

People running local LLMs (llama.cpp, Ollama, LM Studio, vLLM) constantly guess whether a model + context + concurrency config will fit in their VRAM or unified memory — and find out the hard way: multi-gigabyte downloads, out-of-memory aborts, crash-loops, and hours of trial-and-error. The mental model is non-obvious: weights are easy to size, but **KV cache, compute buffers, the prompt cache, sliding-window vs full attention, MoE vs dense, and per-slot context division** all interact, and the failure modes (load-time OOM vs request-time crash) look different.

This hits anyone with a fixed memory budget: homelab/self-hosters on a single GPU or a unified-memory APU (e.g. Ryzen AI Max, Apple Silicon), and small teams standing up an inference box. The cost of guessing wrong is real: wasted bandwidth (10–40 GB per attempt), wasted time, and giving up on configs that would actually have worked with one flag changed.

Evidence: the entire build-out of the "frame" inference host — picking a 27B that was too slow, an MoE that doom-looped, KV-quant and context combos that OOM'd or crashed on the second request, and a `--cache-ram` / `--kv-unified` interaction that took a directed memory sweep to find. A calculator that modeled the budget up front would have collapsed days of iteration into minutes.

## 2. Goals

- **G1 — Fit prediction:** A user can describe their hardware + intended setup and, within ~30 seconds and zero installs, see whether it fits and how memory is allocated. *Measure:* % of sessions that reach a "fits / doesn't fit" verdict.
- **G2 — Reduce failed attempts:** Users configure once in the tool instead of downloading-and-crashing. *Measure:* self-reported "did this save you a download/crash?" (post-use micro-survey) ≥ 60% yes.
- **G3 — Teach the model:** Users leave understanding *why* (KV vs weights vs compute, MoE active params, sliding window). *Measure:* qualitative — the breakdown + warnings are cited as the helpful part.
- **G4 — Shareable:** A configured setup can be shared as a URL so people can swap configs in forums/Discord/Reddit. *Measure:* % of sessions that copy a share link.
- **G5 — Trustworthy numbers:** Estimates are close enough to be actionable and are honestly labeled where they're approximate. *Measure:* estimated-vs-measured within ±15% on a calibration set of real configs.

## 3. Non-Goals

- **Not a benchmark/speed oracle (v1).** We may show a rough tok/s estimate, but we are not promising accurate throughput across backends/hardware — too many variables. *(P2.)*
- **Not a model registry/downloader.** We link out to Hugging Face; we don't host, download, or proxy weights. *(Scope + legal.)*
- **Not auto-detecting the user's hardware.** v1 is manual entry / presets; no client probing of the user's GPU. *(Complexity; privacy.)*
- **Not a config deployer.** We output flags/snippets to copy; we don't SSH into or mutate anyone's machine. *(Scope; safety.)*
- **Not multi-GPU tensor-parallel modeling (v1).** Single memory pool only; TP/PP splitting is a later concern. *(Complexity.)*

## 4. User Stories

- **As a homelab self-hoster**, I want to enter my GPU/unified memory and a model + quant + context + slots, so that I can see if it fits before downloading 25 GB.
- **As a self-hoster**, I want to stack *multiple* model instances (e.g. an agentic model + a creative model + an embeddings model) on one budget, so that I can plan a whole multi-service box.
- **As someone comparing models**, I want to swap model/quant and watch weights + KV change live, so that I can find the largest quant that still leaves room for my context.
- **As a beginner**, I want plain-language warnings ("this OOMs", "f16 KV is the culprit, try q4_0"), so that I learn the levers instead of just seeing red.
- **As a forum helper**, I want to copy a shareable link of a config, so that I can hand someone a working setup in a reply.
- **As a llama.cpp user**, I want the output as ready-to-paste `llama-server` flags, so that I can run exactly what I modeled.
- **(Edge) As a user who over-allocates**, I want the bar to clearly show *over budget* and by how much, so that I know it will fail, not just that it's "full".

## 5. Requirements

### Must-Have (P0)
- **R1 — Memory budget input:** Set total memory (GB/MiB). Presets for common cards/APUs (e.g. 24 GB, 48 GB, 128 GB unified) with a note that usable < physical (carve-outs/overhead).
- **R2 — Model catalogue:** A built-in list of common models with real weight sizes per quant, mmproj sizes, and an architecture tag (dense / MoE-active / sliding-window) that drives the KV estimate. Editable/extendable.
- **R3 — Per-instance config:** model, quant, parallel slots, context per slot, KV cache type (f16/q8_0/q4_0), vision (mmproj on/off), prompt cache on/off.
- **R4 — Add/remove instances:** Stack N instances against one budget.
- **R5 — Live memory breakdown:** Stacked bar + table: weights / mmproj / KV+compute / total per instance, summed vs budget, with free or over-by amount. Updates instantly.
- **R6 — Honest estimate labeling:** Clearly mark weights (exact) vs KV+compute (estimated), and note sub-linear KV for sliding-window/linear-attention models.
- **R7 — Presets:** A few named whole-setup presets to start from.
- **R8 — Copyable output:** Generate `llama-server` flags (and ideally Ollama/LM Studio notes) for the configured instance(s).
- **R9 — Single-file, no-backend, no-deps prototype** remains the core; works offline.

*Acceptance (R5):*
- Given a budget of 24 GB and a single 24 GB-weight instance, When KV>0 is added, Then the bar shows over-budget and the summary shows "OVER by X GB".
- Given an instance toggled off, Then it contributes 0 and is visually dimmed.

*Acceptance (R8):*
- Given a configured agentic instance, When I click Copy, Then I get valid `llama-server` flags reflecting slots, total ctx, KV type, mmproj, and cache settings.

### Nice-to-Have (P1)
- **R10 — Shareable URL state:** Encode the whole config in the URL (hash) for share/restore.
- **R11 — Warnings engine:** Flag known-bad combos (over budget; f16 KV at very long context → OOM; large context × many slots × prompt cache → instability) with the suggested fix.
- **R12 — Community model catalogue:** A JSON the community can PR to, with sizes + arch metadata; the app loads it.
- **R13 — Backend awareness:** Toggle llama.cpp / vLLM / Ollama; adjust output snippet and a couple of memory assumptions.

### Future Considerations (P2)
- **R14 — Rough tok/s estimate** per instance (active params × a hardware tok/s coefficient), clearly labeled approximate.
- **R15 — Hardware presets database** (GPUs + APUs with real usable-memory numbers).
- **R16 — Multi-GPU / tensor-parallel** memory splitting.
- **R17 — KV-cache calculator from real model metadata** (parse GGUF/config: layers, kv-heads, head-dim, sliding-window) for exact KV instead of per-arch coefficients.
- **R18 — "Auto-fit" suggestions:** given a budget + a target model, recommend the largest quant / context / slots that fits.

## 6. Success Metrics

**Leading (days–weeks):**
- Reaches-verdict rate ≥ 80% of sessions (G1).
- Share-link copy rate ≥ 15% of sessions (G4).
- Output (flags) copy rate ≥ 30% of sessions.
- Median time-to-first-verdict < 30 s.

**Lagging (weeks–months):**
- Community catalogue PRs (signals trust + reach).
- Inbound links / mentions from r/LocalLLaMA, llama.cpp discussions, Discords.
- Calibration accuracy: estimated vs measured within ±15% on a maintained test set.

*Targets are hypotheses for a free tool with no auth; revisit after the first community post.*

## 7. Open Questions
- **KV model fidelity (eng):** Per-arch coefficient (fast, approximate) vs metadata-derived exact (R17, more work) — where's the line for "actionable"? *Blocking for trust claims, not for MVP.*
- **Catalogue maintenance (product):** Hand-curated vs community-PR'd vs scraped from HF? Start curated; design the JSON for PRs. *Non-blocking.*
- **Hosting (you):** Cloudflare Pages / GitHub Pages / Vercel — static, so any. *Non-blocking.*
- **Name/brand (you):** `vramculus` is the working name; "VRAM" is recognizable but the tool also covers unified memory — fine, or rebrand? *Non-blocking.*
- **Speed estimates (product):** Worth the credibility risk in v1, or hold for P2? *Lean: hold.*

## 8. Timeline Considerations
- **No hard deadlines** (passion project).
- **Suggested phasing:**
  - **Phase 0 (done):** working single-file prototype (this repo's `prototype/index.html`) — budget, instances, catalogue, breakdown, presets, copyable flags.
  - **Phase 1 (MVP, ship-able):** generalize off the "frame" defaults → generic presets; expand catalogue (R2/R12 seed); URL state (R10); warnings engine (R11); polish + a landing blurb; deploy static.
  - **Phase 2:** community catalogue JSON + PR flow; backend toggle (R13); calibration test set.
  - **Phase 3:** tok/s estimate (R14), hardware DB (R15), GGUF-metadata KV (R17), auto-fit (R18).

---

## Appendix: prototype provenance & the memory model

The prototype began as a memory map for one real machine (a 128 GB unified-memory APU running several llama.cpp instances). Calibration anchors captured during that build:
- Device budget: ~115 GB GTT of 128 GB unified.
- A 26B-A4B MoE at 8×256K context with q4_0 KV measured ~28 GB total (≈14 GB weights + ~1.3 GB mmproj + ~12.8 GB KV+compute).
- f16 KV at 256K context OOM'd; q4_0 KV fit — confirming KV-quant as a primary lever.
- `--cache-ram 0` (disable prompt cache) was required for 8×256K stability.

The model: **weights are exact** (file sizes per quant). **KV+compute is estimated** as `base_compute + kvRate[arch] × total_tokens × kvQuantFactor`, calibrated to the anchor above. Sliding-window (Gemma) and linear/DeltaNet-attention (Qwen3.6) models get lower `kvRate` because their real KV grows sub-linearly with context — a key reason 256K context is even feasible. R17 would replace coefficients with metadata-derived exact KV.
