# vramculus Frontend Standards

> **For AI Agents:** Conventions for the React/Next.js frontend. Follow these when building or changing UI. For system architecture and the calculation engine, see [`ARCHITECTURE.md`](./ARCHITECTURE.md).

> **Status:** Target standards for the Next.js migration. The current UI is the single-file `prototype/index.html`; these rules govern its rebuild.

## Table of Contents

1. [Stack](#stack)
2. [Directory Layout](#directory-layout)
3. [The Golden Rule: UI Never Does Math](#the-golden-rule-ui-never-does-math)
4. [State Management](#state-management)
5. [URL & File State](#url--file-state-r10r19)
6. [Server Features & Graceful Degradation](#server-features--graceful-degradation)
7. [Component Catalogue](#component-catalogue)
8. [Styling & Design Tokens](#styling--design-tokens)
9. [shadcn/ui Usage](#shadcnui-usage)
10. [Data Fetching](#data-fetching)
11. [Accessibility](#accessibility)
12. [Performance](#performance)
13. [Testing the UI](#testing-the-ui)

---

## Stack

| Concern | Choice | Notes |
| --- | --- | --- |
| Framework | **Next.js (App Router)** | TypeScript, React Server Components where they help; the calculator itself is a Client Component. |
| Styling | **Tailwind CSS** | Utility-first; design tokens via CSS variables (port the prototype's palette). |
| Components | **shadcn/ui** | Copy-in primitives (Button, Select, Input, Switch, Tooltip, Dialog, Toast). v0 emits these. |
| State | **Zustand** (or `useReducer` + context) | A single `Setup` store. See [State Management](#state-management). |
| Validation | **zod** | Shared schemas from `lib/core` — never redefine shapes in the UI. |
| Charts | Plain CSS/flex for the stacked bar | The prototype's bar is just flex divs; keep it dependency-free. No charting library for the budget bar. |

Pin versions in `package.json`; do not float majors. v0-generated code is welcome as a starting point but must be refactored to obey these standards (especially the golden rule below) before it lands.

---

## Directory Layout

```
src/
├── app/
│   ├── page.tsx              # the calculator (Client Component shell)
│   ├── layout.tsx
│   └── api/                  # Route Handlers — see ARCHITECTURE.md (NOT frontend)
├── components/
│   ├── calculator/           # BudgetBar, InstanceCard, Breakdown, WarningList, FlagOutput
│   ├── catalogue/            # ModelPicker, HfImportDialog
│   └── ui/                   # shadcn/ui primitives (generated)
├── hooks/                    # useSetup, useServerFeatures, useShareLink
├── lib/
│   ├── core/                 # the engine — pure, no React (see ARCHITECTURE.md)
│   └── client/               # browser-only helpers: url-state, clipboard, fetch wrappers
└── styles/                   # globals.css with token definitions
```

`src/components` must never import from `src/server` or `node:*` — that would drag server code into the client bundle and is a build/lint failure.

---

## The Golden Rule: UI Never Does Math

**Every memory figure, flag string, warning, and estimate comes from `lib/core`.** A component may format and display; it must not compute.

```tsx
// WRONG — math in the component, will drift from the flags/output
const kv = slots * ctx * 0.0184 * 0.28;

// RIGHT — single source of truth
import { computeInstance } from "@/lib/core";
const { kvCompute } = computeInstance(instance, model);
```

This is the same discipline as the prototype, where `instMem()` was the one calculator — but now enforced as the boundary between `lib/core` and every component. If you find yourself writing a number formula in a `.tsx` file, stop and move it to core.

---

## State Management

One canonical client object: `Setup` (defined in `lib/core`). It holds the budget, hardware tier, and the instance list. Everything renders from it; everything mutates it through typed actions.

```ts
// hooks/useSetup.ts
type SetupStore = {
  setup: Setup;
  setBudget(mib: number): void;
  addInstance(): void;
  removeInstance(index: number): void;
  updateInstance(index: number, patch: Partial<InstanceConfig>): void;
  loadPreset(name: string): void;
  importSetup(json: unknown): Result;   // validates via lib/core schema
  reset(): void;
};
```

Rules:
- **No derived numbers in state.** Totals, free/over, warnings, flags are computed on render from `lib/core`, never stored. (The prototype recomputed on every input event; keep that — it is correct and cheap.)
- **Presets** are `Setup` factories from `lib/core`, not UI code.
- Changing a model resets an incompatible quant/vision (as the prototype does) — that logic lives in the store action, calling core helpers.

---

## URL & File State (R10/R19)

- **Share link:** serialize `Setup` → compress → base64url → write to `location.hash` (`#s=`). `useShareLink` reads the hash on mount, validates with the core schema, and loads it; invalid hash → defaults + a toast. Never use query params or the server for share state — hash keeps it static-host and offline friendly.
- **Export/import file:** the same `Setup` JSON. Export downloads a pretty-printed `.json`; import accepts paste (textarea in a Dialog) or file upload, validated by the same schema. Round-trip must be exact (PRD R19 acceptance).
- The URL hash and the exported file are the **same canonical object** — implement one serializer, reuse it.

---

## Server Features & Graceful Degradation

The calculator works with the backend down (PRD R9). Server-backed controls must degrade, never break.

- `useServerFeatures` probes `GET /api/health` once on mount and exposes `{ hfImport, tokenEstimate, llamaBridge }` booleans.
- Controls for server features render **disabled with a Tooltip** ("Available when the backend is running") when their feature is false.
- No component may `await` a server call during initial render. Server data is fetched lazily on user action (e.g. clicking "Import from Hugging Face") and is purely additive.
- A failed server fetch shows an inline error/toast; it never replaces calculator content.

---

## Component Catalogue

Port the prototype's UI into discrete components:

| Component | From prototype | Responsibility |
| --- | --- | --- |
| `BudgetInput` | budget number field | Set total budget (MiB) with presets for common cards/APUs (R1). |
| `PresetBar` | `PRESETS` buttons | Load whole-setup presets (R7). |
| `InstanceCard` | `.inst` block | One instance: model, quant, slots, context, KV type, vision, prompt cache, **thinking toggle (R23)**, enable/remove. |
| `BudgetBar` | `.bar` / `.seg` | Stacked memory bar, per-instance segments + free/over, scaled to budget (R5). |
| `Breakdown` | `#breakdown` table | Per-instance weights / mmproj / KV+compute / total, with the exact-vs-estimate marker (R6). |
| `Summary` | `.summary` | "X GB used of Y · free / OVER by Z" (R5 acceptance). |
| `WarningList` | `.warnbox` | Renders `lib/core` warnings with their fixes (R11). |
| `FlagOutput` | `#output` + copy | Copyable `llama-server` flags; whole-setup export (R8/R20). |
| `ModelPicker` | model `<select>` | Choose from the merged catalogue. |
| `HfImportDialog` | _(new)_ | Paste an HF repo URL, import metadata (R25). |
| `ShareImportControls` | _(new)_ | Copy share link, export/import JSON (R10/R19). |

Each component is dumb about math: it receives computed values or calls `lib/core`, and emits store actions.

---

## Styling & Design Tokens

Port the prototype's dark theme into CSS variables; do not invent a new palette. These are the source tokens (from `prototype/index.html`):

```css
:root {
  --bg:     #0e1116;  --panel:  #161b22;  --panel-2: #1c232d;
  --border: #2d333b;  --text:   #e6edf3;  --dim:     #8b949e;
  --accent: #58a6ff;  --good:   #3fb950;  --warn:    #d29922;  --bad: #f85149;
  --mono: 'SF Mono', ui-monospace, Menlo, Consolas, monospace;
}
```

Conventions:
- Map these to Tailwind theme tokens (`bg-panel`, `text-dim`, `text-accent`, etc.) rather than hardcoding hex in components.
- **Monospace for all numbers** — memory figures, flags, context sizes (as the prototype does). Sans-serif for prose/labels.
- Over-budget is `--bad`; within-budget free is `--good`; estimates/warnings use `--warn`. Color is meaningful, not decorative — but never color-only (pair with text/icon for accessibility).
- Two-pane layout on desktop (controls left, live preview right), stacking to single-column on mobile.

A standalone DESIGN-SYSTEM.md is intentionally out of scope for now; these tokens live here until the component set is large enough to warrant splitting it out.

---

## shadcn/ui Usage

- Generate primitives into `src/components/ui`; restyle them with the tokens above, do not fight the defaults with overrides scattered across features.
- Use `Select` for model/quant/context, `Switch` for vision/prompt-cache/thinking toggles, `Tooltip` for the exact-vs-estimate and disabled-feature hints, `Dialog` for HF import and JSON import, `Toast` for copy/share/error feedback.
- Keep primitives unopinionated; product behavior lives in `components/calculator`, not in the ui primitives.

---

## Data Fetching

- Server features use plain `fetch` to `/api/*` through thin wrappers in `lib/client`. No global data-fetching library is required for the foundation; add React Query only if cache/invalidation needs grow.
- Always validate API responses with the shared zod schemas before using them.
- Catalogue: load built-in synchronously from the bundle; fetch community/HF additions lazily and merge client-side.

---

## Accessibility

- Every control has a label; the budget bar segments have accessible names (instance + size).
- Don't encode meaning in color alone — over/under budget also shows text ("OVER by X GB").
- Keyboard: all controls reachable and operable; Dialogs trap focus and close on Escape (shadcn handles this — don't break it).
- Respect `prefers-reduced-motion` for the bar transition.

---

## Performance

- Recompute-on-change is fine — the model is cheap (it was instant in the prototype). Do not prematurely memoize.
- The calculator is a Client Component; keep server-only and heavy code out of its bundle (enforced by the import boundaries).
- Lazy-load the HF import dialog and any llama-bridge UI — they aren't needed for first paint or offline use.

---

## Testing the UI

- Component tests (Vitest + Testing Library) for `BudgetBar`, `Breakdown`, `WarningList`, `FlagOutput`.
- An **offline smoke test**: render the calculator with `fetch` stubbed to reject, assert it still computes and shows results (guards R9).
- A share-link round-trip test: build a `Setup`, serialize to hash, reload from hash, assert equality (guards R10).
- Visual/interaction logic that depends on numbers asserts against `lib/core` outputs, never hardcoded expected numbers that could drift.
