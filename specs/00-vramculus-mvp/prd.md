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
- **Not auto-detecting the user's hardware (v1).** v1 is manual entry / presets; no client probing of the user's GPU. *(Complexity; privacy.)* — *opt-in, system-aware estimation is planned as **R26** for a later version.*
- **Not a config deployer (v1).** We output flags/snippets to copy; we don't SSH into or mutate anyone's machine. *(Scope; safety.)* — *safety-gated live read + apply to your own llama.cpp is planned as **R27** for a later version.*
- **Not multi-GPU tensor-parallel modeling (v1).** Single memory pool only; TP/PP splitting is a later concern. *(Complexity.)*

## 4. User Stories

- **As a homelab self-hoster**, I want to enter my GPU/unified memory and a model + quant + context + slots, so that I can see if it fits before downloading 25 GB.
- **As a self-hoster**, I want to stack *multiple* model instances (e.g. an agentic model + a creative model + an embeddings model) on one budget, so that I can plan a whole multi-service box.
- **As someone comparing models**, I want to swap model/quant and watch weights + KV change live, so that I can find the largest quant that still leaves room for my context.
- **As a beginner**, I want plain-language warnings ("this OOMs", "f16 KV is the culprit, try q4_0"), so that I learn the levers instead of just seeing red.
- **As a forum helper**, I want to copy a shareable link of a config, so that I can hand someone a working setup in a reply.
- **As a llama.cpp user**, I want the output as ready-to-paste `llama-server` flags, so that I can run exactly what I modeled.
- **As a self-hoster**, I want to export my whole planned setup (all instances + budget) as a file, so that I can version it in git, re-load it later, or share it as a gist — not just as a URL.
- **As an ops-minded user**, I want to export the full set of `llama-server` commands for every instance at once (and optionally a docker-compose or systemd/nix snippet), so that I can stand up the whole box from the plan.
- **As a returning user**, I want to paste or upload a previously exported JSON to restore my exact setup, so that I don't have to rebuild it by hand.
- **As someone choosing between models**, I want a rough tokens-per-second estimate per instance based on its active params and my hardware tier, so that I can rule out configs that will be painfully slow before I download them — while understanding the number is directional only.
- **As a reasoning-model user**, I want a per-instance toggle for whether the model runs with thinking enabled, so that the generated flags are correct and I'm warned about flag+tool-call combinations that are known to be unstable on some backends.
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
- **R11 — Warnings engine:** Flag known-bad combos (over budget; f16 KV at very long context → OOM; large context × many slots × prompt cache → instability; unstable thinking-flag + tool-call combinations per R23) with the suggested fix.
- **R12 — Community model catalogue:** A JSON the community can PR to, with sizes + arch metadata; the app loads it.
- **R13 — Backend awareness:** Toggle llama.cpp / vLLM / Ollama; adjust output snippet and a couple of memory assumptions.
- **R19 — Config export/import (JSON):** Export the whole setup (all instances + budget + per-instance settings) to a canonical JSON config file, and import it back (paste or upload) to restore the exact setup. This is the file/persistence counterpart to the URL-shareable state (R10): R10 is for quick share/restore links, R19 is for files you can version in git, save, or attach as a gist. The JSON is the canonical, round-trippable representation.
- **R20 — Whole-setup command export:** One-click export of the full set of `llama-server` commands for *every* instance at once (the multi-instance superset of the single-instance output in R8), as copyable text / a downloadable file.
- **R21 — Hardware tier selector:** A per-setup (or per-instance) hardware-class picker — e.g. consumer GPU / unified-memory APU / datacenter GPU — that supplies the coefficient for the tok/s estimate (R14). Standalone P1 enabler; ships ahead of the estimate itself.
- **R22 — Active-params catalogue metadata:** Extend the model catalogue (R2) with active-parameter counts (dense = all params; MoE = active params only), feeding both the architecture tag and the tok/s estimate (R14). P1 enabler; valuable as catalogue data even before R14 lands.
- **R23 — Thinking / non-thinking toggle (per instance):** A per-instance toggle for whether a reasoning/thinking model runs with thinking enabled. Emits the correct output flags (e.g. llama.cpp `--reasoning on/off` or `--chat-template-kwargs {"enable_thinking":...}`, plus `--reasoning-budget`) in R8/R20 output, and feeds the warnings engine (R11) with known-unstable flag+tool-call combinations. May modestly increase the tok/s/latency picture (R14) since thinking adds output tokens.

*Acceptance (R19):*
- Given a multi-instance setup, When I export JSON and then import that same JSON into a fresh session, Then the restored budget and every instance's settings match exactly (round-trip).
- Given a JSON exported by a compatible version, When I paste it into the import field, Then the setup loads without manual re-entry.

*Acceptance (R20):*
- Given N configured instances, When I click Export commands, Then I get N valid `llama-server` invocations, each reflecting that instance's slots, total ctx, KV type, mmproj, cache, and thinking settings.

*Acceptance (R23):*
- Given a thinking-capable model with the toggle on, When I view the output, Then the flags include the thinking-enabled form (e.g. `--chat-template-kwargs {"enable_thinking":true}` or `--reasoning on`) and any configured `--reasoning-budget`; with the toggle off, the thinking-disabled form is emitted instead.
- Given the toggle on together with tool-calls on a backend with a known-unstable combination, When the breakdown renders, Then R11 surfaces a stability warning (real finding: `--reasoning on` + tool calls crashed Gemma 4 in a recent llama.cpp build; `--chat-template-kwargs enable_thinking:true` was stable) and suggests the stable form.

### Future Considerations (P2)
- **R14 — Rough tok/s estimate** per instance, driven by active params (dense = all params; MoE = active params only, from R22), quant, and a hardware-class coefficient (from the R21 tier selector). **Directional only** and clearly labeled approximate — throughput varies wildly by backend/hardware, so the number is a credibility risk and must never be presented as exact. Thinking-enabled instances (R23) skew effective latency upward (more output tokens).
- **R15 — Hardware presets database** (GPUs + APUs with real usable-memory numbers).
- **R16 — Multi-GPU / tensor-parallel** memory splitting.
- **R17 — KV-cache calculator from real model metadata** (parse GGUF/config: layers, kv-heads, head-dim, sliding-window) for exact KV instead of per-arch coefficients.
- **R18 — "Auto-fit" suggestions:** given a budget + a target model, recommend the largest quant / context / slots that fits.
- **R24 — Deployment-snippet export:** Extend the whole-setup export (R20) to also emit a `docker-compose` and/or systemd/nix snippet for the full multi-instance setup, so the plan can be turned into a reproducible deployment artifact.
- **R25 — Hugging Face auto-import:** Pull model metadata directly from Hugging Face — the quant list, *real* file sizes per quant, and architecture details (params, layers, MoE active params, attention type) — to populate/extend the catalogue automatically instead of hand-curating it (supersedes and feeds R12/R17). Read-only metadata only; still **not** hosting, downloading, or proxying weights (the "not a downloader" non-goal stands). *As a user, I want to paste a HF repo URL and have its quants + sizes appear in the calculator so I don't hand-enter numbers.* *Acceptance: Given a valid HF GGUF repo, When imported, Then each quant appears with its true file size and the model gets an architecture tag driving its KV estimate.*
- **R26 — System-aware speed estimation (+ optional hardware detection):** Refine the tok/s estimate (R14) using the user's *actual* system — memory bandwidth and compute class, either entered precisely or (opt-in) detected — instead of only a coarse hardware-tier coefficient (R21). This **revises the v1 "no hardware auto-detection" non-goal** for a later version. *As a user, I want a speed estimate tuned to my specific machine, not just a generic tier.* Still clearly labeled approximate.
- **R27 — Live llama.cpp integration (read + apply):** Connect to a running `llama-server` / inference host to (a) **read** the current running configuration and reflect *actual* memory usage (calibrating the estimates against reality), and (b) optionally **apply** a planned configuration — update flags / restart instances — closing the loop from *plan → deployed*. This **revises the v1 "not a config deployer" non-goal**. Must be strongly safety-gated: opt-in, explicit per-action confirmation, scoped to instances the user owns, read-before-write, never silent. *As a user, I want to push my planned setup to my box (and have the tool verify it against what's actually running) instead of hand-copying flags and crashing on the second request.*

## 6. Success Metrics

**Leading (days–weeks):**
- Reaches-verdict rate ≥ 80% of sessions (G1).
- Share-link copy rate ≥ 15% of sessions (G4).
- Output (flags) copy rate ≥ 30% of sessions.
- Config export/import usage (JSON or command export) ≥ 10% of sessions — signals plans being persisted/deployed, not just glanced at (R19/R20).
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
- **Speed estimates (product):** Worth the credibility risk in v1, or hold for P2? *Lean: hold — but land the enablers (hardware tier selector R21, active-params metadata R22) at P1 so the estimate is a small step when we take it.*
- **tok/s coefficients (eng):** Where do hardware-tier coefficients come from — hand-set per tier, or a small community-contributed table — and how do we keep the "directional only" framing honest as people inevitably treat the number as a benchmark? *Non-blocking; tied to R14.*
- **Thinking-flag emission (eng):** Flag spelling for thinking-on/off diverges across backends and builds (`--reasoning on/off` vs `--chat-template-kwargs {"enable_thinking":...}`, `--reasoning-budget`), and some combos are unstable with tool calls. Encode this as catalogue/backend metadata vs hard-coded rules? *Non-blocking; tied to R23/R11/R13.*

## 8. Timeline Considerations
- **No hard deadlines** (passion project).
- **Suggested phasing:**
  - **Phase 0 (done):** working single-file prototype (this repo's `prototype/index.html`) — budget, instances, catalogue, breakdown, presets, copyable flags.
  - **Phase 1 (MVP, ship-able):** generalize off the "frame" defaults → generic presets; expand catalogue (R2/R12 seed); URL state (R10); warnings engine (R11); thinking/non-thinking toggle + flag emission (R23); JSON config export/import (R19) and whole-setup command export (R20); polish + a landing blurb; deploy static.
  - **Phase 2:** community catalogue JSON + PR flow; backend toggle (R13); active-params catalogue metadata (R22) and hardware tier selector (R21) as tok/s enablers; calibration test set.
  - **Phase 3:** tok/s estimate (R14, building on R21/R22), deployment-snippet export (R24), hardware DB (R15), GGUF-metadata KV (R17), auto-fit (R18).
  - **Phase 4 (live + automated):** Hugging Face auto-import of models/quants/sizes (R25); system-aware / hardware-detected speed estimates (R26); live llama.cpp **read + safety-gated apply** (R27) — completing the *plan → verify-against-reality → deploy* loop. These turn vramculus from a calculator into a control surface, so each carries real safety/scope weight (mutating live systems, hardware probing) and ships last and deliberately.

---

## Appendix: prototype provenance & the memory model

The prototype began as a memory map for one real machine (a 128 GB unified-memory APU running several llama.cpp instances). Calibration anchors captured during that build:
- Device budget: ~115 GB GTT of 128 GB unified.
- A 26B-A4B MoE at 8×256K context with q4_0 KV measured ~28 GB total (≈14 GB weights + ~1.3 GB mmproj + ~12.8 GB KV+compute).
- f16 KV at 256K context OOM'd; q4_0 KV fit — confirming KV-quant as a primary lever.
- `--cache-ram 0` (disable prompt cache) was required for 8×256K stability.

The model: **weights are exact** (file sizes per quant). **KV+compute is estimated** as `base_compute + kvRate[arch] × total_tokens × kvQuantFactor`, calibrated to the anchor above. Sliding-window (Gemma) and linear/DeltaNet-attention (Qwen3.6) models get lower `kvRate` because their real KV grows sub-linearly with context — a key reason 256K context is even feasible. R17 would replace coefficients with metadata-derived exact KV.
