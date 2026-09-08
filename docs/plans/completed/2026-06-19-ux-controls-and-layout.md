# UX Controls and Layout Refactor Implementation Plan

> **For OpenCode:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Replace the hand-rolled HTML controls and the stacked two-pane layout with polished, accessible shadcn/ui-based controls (sliders, segmented toggles, switches, tabs, collapsible instance cards) and a clearer page structure (a global toolbar, a sticky verdict panel, tabbed output), changing zero calculation behavior.

**Architecture:** Pure presentation refactor. Every memory figure, flag, warning, and tok/s estimate still comes from `src/lib/core` through the `useSetup`/`useCatalogue` stores — no `.tsx` file computes anything. We adopt shadcn/ui primitives (Radix-backed) restyled onto the existing design tokens, build the new controls as thin wrappers in `src/components/calculator`, and recompose `src/app/page.tsx` into a toolbar + scrollable instance list + sticky verdict panel. The budget bar stays hand-rolled flex divs (no charting library). See [`../FRONTEND-STANDARDS.md`](../FRONTEND-STANDARDS.md) and [`../ARCHITECTURE.md`](../ARCHITECTURE.md).

**Tech Stack:** Next.js 16 (App Router), React 19, TypeScript `strict`, Tailwind CSS v4 (CSS-first config via `@theme inline`), shadcn/ui (Radix UI + class-variance-authority + clsx + tailwind-merge), lucide-react icons, Zustand, Vitest + Testing Library + user-event.

**Assumptions:**
- The foundation and token-speed plans are complete: `src/lib/core` exposes `computeInstance`, `computeSetup`, `generateForBackend`, `warnings`, `estimateTokensPerSecond`, `getModel`, `presets`/`presetNames`, the catalogue, and all types. The `useSetup` and `useCatalogue` Zustand stores and the current calculator components exist exactly as read on 2026-06-19.
- **This is a UX/layout refactor only.** No file under `src/lib/core` is created, modified, or deleted. No calculation, flag, warning, schema, or estimate behavior changes. If a task seems to need a core change, stop and flag it.
- **shadcn/ui is adopted (decision (a) over keeping hand-rolled).** FRONTEND-STANDARDS already endorses shadcn; the win is accessible Slider/Switch/Tabs/Tooltip/Collapsible/Select/Dialog (keyboard operability, focus trapping, ARIA wiring) we would otherwise hand-build and get wrong. Tradeoff: it adds Radix UI + cva/clsx/tailwind-merge + lucide-react dependencies and a `cn` helper, and every primitive must be restyled onto the existing tokens (`--bg`/`--panel`/`--accent`/…) rather than shadcn's default palette. The budget bar is **not** a shadcn component — it stays flex divs.
- **Tailwind v4 + React 19 compatibility:** the repo uses Tailwind v4 CSS-first config (`@import "tailwindcss"` + `@theme inline` in `globals.css`; there is **no** `tailwind.config.ts` and we do not add one). The current `shadcn@latest` CLI detects Tailwind v4 and emits primitives that use CSS variables and the `new-york` style. Radix UI and lucide-react both declare React 19 support; pin exact versions (no floating majors, per FRONTEND-STANDARDS). If `npm install` reports a peer conflict from a stale transitive Radix peer, prefer bumping that package to a React-19-compatible version over `--legacy-peer-deps`.
- **Collapse/expand state is ephemeral UI state, not part of `Setup`.** It lives in local component state, so the `Setup` schema, share-link, and JSON export round-trip (R10/R19) are untouched. (Open question below.)
- The dev/start/docker port is **8462** (`package.json` runs `next dev`/`next start -p 8462`). All manual and docker verification targets 8462.
- Existing tests must stay green throughout; new interactive controls get new component tests. `src/components/calculator/calculator.test.tsx` and `offline.test.tsx` are the regression guard for "values come from `lib/core`" and "works offline" — never weaken them.

---

## Token bridge (reference for Task 1)

shadcn primitives use semantic utility classes (`bg-background`, `text-foreground`, `border-input`, `bg-primary`, `text-muted-foreground`, `bg-destructive`, `ring-ring`). Map them onto the **existing** palette — do not invent colors. Add to `:root` and to the `@theme inline` block in `src/app/globals.css`:

| shadcn variable | maps to existing token |
| --- | --- |
| `--background` | `var(--bg)` |
| `--foreground` | `var(--text)` |
| `--card`, `--popover` | `var(--panel)` |
| `--card-foreground`, `--popover-foreground` | `var(--text)` |
| `--primary` | `var(--accent)` |
| `--primary-foreground` | `var(--bg)` |
| `--secondary`, `--muted`, `--accent` (shadcn's) | `var(--panel-2)` |
| `--secondary-foreground`, `--accent-foreground` | `var(--text)` |
| `--muted-foreground` | `var(--dim)` |
| `--border`, `--input` | `var(--border)` |
| `--ring` | `var(--accent)` |
| `--destructive` | `var(--bad)` |
| `--destructive-foreground` | `var(--text)` |
| `--radius` | `0.5rem` |

The existing `--good`/`--warn`/`--bad` tokens remain the authoritative semantic colors for over/under-budget and estimate markers; shadcn's `--destructive` is just an alias of `--bad` so primitive defaults look right.

---

## Task 1: shadcn/ui foundation + token bridge

**Files:**
- Create: `src/lib/utils.ts` (the `cn` helper), `components.json`
- Create: `src/components/ui/{button,select,switch,slider,tabs,tooltip,dialog,collapsible,toggle-group,toggle}.tsx` (shadcn-generated, restyled to tokens)
- Modify: `src/app/globals.css` (add the semantic aliases from the [token bridge](#token-bridge-reference-for-task-1)), `package.json` (new pinned deps)
- Modify: `src/app/layout.tsx` (wrap `children` in shadcn `TooltipProvider`)
- Test: `src/components/ui/ui-smoke.test.tsx`

**Acceptance Criteria:**
- [ ] `npm install` completes with no peer-dependency error; `package.json` pins exact versions (no `^`/`~` on the new Radix/cva/clsx/tailwind-merge/lucide-react deps).
- [ ] `src/lib/utils.ts` exports `cn(...inputs: ClassValue[]): string` using `clsx` + `twMerge`.
- [ ] `src/components/ui/` contains `button.tsx`, `select.tsx`, `switch.tsx`, `slider.tsx`, `tabs.tsx`, `tooltip.tsx`, `dialog.tsx`, `collapsible.tsx`, and `toggle-group.tsx`, each importing `cn` from `@/lib/utils`.
- [ ] `globals.css` defines every semantic alias in the token bridge table under `:root` and registers each as a `--color-*` (and `--radius`) entry inside `@theme inline`.
- [ ] A smoke test renders `<Button>`, `<Switch>`, and a `<ToggleGroup>` without throwing and finds their accessible roles.
- [ ] `npm test`, `npm run lint`, and `npx tsc --noEmit` all pass; no existing test changed.
- [ ] No file under `src/lib/core` changed.

**Step 1: Install dependencies (pinned).**

```bash
npm install class-variance-authority clsx tailwind-merge lucide-react radix-ui
```
Then edit `package.json` to pin the installed versions exactly (strip the `^`). Record the resolved versions in the commit body.

**Step 2: Initialize shadcn against the existing tokens.**

```bash
npx shadcn@latest init
```
When prompted: style `new-york`, base color `neutral`, CSS variables **yes**. After it runs, **revert any change it made to the existing `--bg`/`--panel`/… tokens** — those stay. Keep only the generated `components.json` and `src/lib/utils.ts`. Then hand-edit `src/app/globals.css` to add the [token bridge](#token-bridge-reference-for-task-1) aliases (init may add a partial set; reconcile to the table exactly).

**Step 3: Add the primitives.**

```bash
npx shadcn@latest add button select switch slider tabs tooltip dialog collapsible toggle-group
```
Skim each generated file: confirm it imports `cn` from `@/lib/utils` and uses semantic classes (which now resolve to our tokens). Do not scatter per-component color overrides — the token bridge does the theming.

**Step 4: Provide the tooltip context.** Wrap `children` in `src/app/layout.tsx`:

```tsx
import { TooltipProvider } from "@/components/ui/tooltip";
// ...
<body className="min-h-full flex flex-col">
  <TooltipProvider delayDuration={200}>{children}</TooltipProvider>
</body>
```

**Step 5: Write the smoke test** `src/components/ui/ui-smoke.test.tsx`:

```tsx
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

describe("shadcn ui primitives", () => {
  it("render with accessible roles", () => {
    render(
      <>
        <Button>Go</Button>
        <Switch aria-label="toggle" />
        <ToggleGroup type="single" value="a" aria-label="kv">
          <ToggleGroupItem value="a">A</ToggleGroupItem>
        </ToggleGroup>
      </>,
    );
    expect(screen.getByRole("button", { name: "Go" })).toBeInTheDocument();
    expect(screen.getByRole("switch", { name: "toggle" })).toBeInTheDocument();
  });
});
```

**Step 6: Run the gates.**

Run: `npm test && npm run lint && npx tsc --noEmit`
Expected: PASS / clean.

**Step 7: Commit**

```bash
git add -A
git commit -m "chore(ui): add shadcn/ui primitives restyled onto existing tokens"
```

---

## Task 2: `duplicateInstance` store action

**Files:**
- Modify: `src/hooks/useSetup.ts`
- Test: `src/hooks/useSetup.test.ts` (extend; create if absent)

**Acceptance Criteria:**
- [ ] `SetupStore` gains `duplicateInstance: (index: number) => void`.
- [ ] Calling it inserts a deep copy of `instances[index]` immediately **after** the source, leaving all other instances unchanged.
- [ ] The copy is a distinct object (mutating the original later does not change the copy).
- [ ] An out-of-range index is a no-op (no throw, length unchanged).
- [ ] No derived numbers stored; no change to `src/lib/core`.

**Step 1: Write the failing test** (extend `src/hooks/useSetup.test.ts`):

```ts
import { describe, it, expect, beforeEach } from "vitest";
import { useSetup } from "./useSetup";

describe("duplicateInstance", () => {
  beforeEach(() => useSetup.getState().reset());

  it("inserts a copy right after the source", () => {
    const store = useSetup.getState();
    store.addInstance();
    const before = useSetup.getState().setup.instances.length;
    useSetup.getState().updateInstance(0, { name: "alpha" });
    useSetup.getState().duplicateInstance(0);
    const after = useSetup.getState().setup.instances;
    expect(after.length).toBe(before + 1);
    expect(after[1].name).toBe("alpha");
    expect(after[1]).not.toBe(after[0]); // distinct object
  });

  it("is a no-op for an out-of-range index", () => {
    const len = useSetup.getState().setup.instances.length;
    useSetup.getState().duplicateInstance(99);
    expect(useSetup.getState().setup.instances.length).toBe(len);
  });
});
```

**Step 2: Run** `npm test src/hooks/useSetup.test.ts` → FAIL (`duplicateInstance is not a function`).

**Step 3: Implement** in `src/hooks/useSetup.ts` — add to the type and the store:

```ts
duplicateInstance: (index) =>
  set((s) => {
    const source = s.setup.instances[index];
    if (!source) return s;
    const copy: InstanceConfig = { ...source };
    const instances = [...s.setup.instances];
    instances.splice(index + 1, 0, copy);
    return { setup: { ...s.setup, instances } };
  }),
```

**Step 4: Run** `npm test src/hooks/useSetup.test.ts` → PASS.

**Step 5: Commit** `git commit -am "feat(ui): duplicateInstance store action"`

---

## Task 3: Presentation helpers for sliders + readouts

**Files:**
- Modify: `src/lib/client/format.ts`
- Create: `src/lib/client/controls.ts`
- Test: `src/lib/client/controls.test.ts`

**Acceptance Criteria:**
- [ ] `controls.ts` exports `CTX_OPTIONS: number[]` = `[2048, 4096, 8192, 16384, 32768, 65536, 131072, 262144]` (moved out of `InstanceCard`).
- [ ] `ctxIndex(tokens: number): number` returns the index of the nearest option (exact match → its index; an unlisted value snaps to the closest by absolute difference).
- [ ] `ctxFromIndex(index: number): number` returns `CTX_OPTIONS[clamp(index, 0, len-1)]`.
- [ ] `SLOTS_MIN = 1`, `SLOTS_MAX = 16` exported.
- [ ] `format.ts` keeps `gb`/`gb2`/`ctxLabel` and gains `formatTokensPerSecond(tps: number): string` returning `"86"` for `85.7` and `"6.7"` for `6.7` (round when `>= 10`, one decimal otherwise) — extracted from `SpeedEstimate`'s local `format`.
- [ ] Pure helpers: no React/Next/Node/`lib/core` import; these format/normalize, they do not model memory.

**Step 1: Write the failing test** `src/lib/client/controls.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { CTX_OPTIONS, ctxIndex, ctxFromIndex, SLOTS_MIN, SLOTS_MAX } from "./controls";
import { formatTokensPerSecond } from "./format";

describe("control helpers", () => {
  it("maps context value to slider index and back", () => {
    expect(ctxIndex(8192)).toBe(2);
    expect(ctxFromIndex(2)).toBe(8192);
    expect(ctxIndex(262144)).toBe(CTX_OPTIONS.length - 1);
  });
  it("snaps an unlisted context to the nearest option", () => {
    expect(ctxFromIndex(ctxIndex(9000))).toBe(8192);
  });
  it("clamps the index", () => {
    expect(ctxFromIndex(-5)).toBe(CTX_OPTIONS[0]);
    expect(ctxFromIndex(999)).toBe(CTX_OPTIONS[CTX_OPTIONS.length - 1]);
  });
  it("exposes slot bounds", () => {
    expect([SLOTS_MIN, SLOTS_MAX]).toEqual([1, 16]);
  });
  it("formats tok/s like the prior inline helper", () => {
    expect(formatTokensPerSecond(85.7)).toBe("86");
    expect(formatTokensPerSecond(6.7)).toBe("6.7");
  });
});
```

**Step 2: Run** `npm test src/lib/client/controls.test.ts` → FAIL.

**Step 3: Implement** `controls.ts` and add `formatTokensPerSecond` to `format.ts`.

**Step 4: Run** the test → PASS. Update `SpeedEstimate.tsx` to import `formatTokensPerSecond` and delete its local `format` (run `npm test src/components/calculator/SpeedEstimate.test.tsx` → still PASS).

**Step 5: Commit** `git commit -am "feat(ui): slider/readout presentation helpers"`

---

## Task 4: Segmented KV-type control

**Files:**
- Create: `src/components/calculator/KvTypeToggle.tsx`
- Modify: `src/components/calculator/InstanceCard.tsx` (replace the KV `<select>`)
- Test: `src/components/calculator/KvTypeToggle.test.tsx`

**Acceptance Criteria:**
- [ ] `KvTypeToggle` renders a `ToggleGroup` (type single) with three items: `f16`, `q8_0`, `q4_0`, the current `value` pressed.
- [ ] The group has an accessible name "KV cache type"; each item is a `radio`/`button` reachable by keyboard.
- [ ] Selecting a different item calls `onChange(value: KvType)` exactly once with that value; re-pressing the active item does **not** emit `undefined` (ignore empty deselection).
- [ ] `InstanceCard` renders `KvTypeToggle` in place of the old select and forwards `kvType`/`onChange({ kvType })`.
- [ ] No math in either component; existing tests still pass.

**Step 1: Write the failing test** `src/components/calculator/KvTypeToggle.test.tsx`:

```tsx
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { KvTypeToggle } from "./KvTypeToggle";

it("emits the chosen kv type and ignores empty deselection", async () => {
  const onChange = vi.fn();
  render(<KvTypeToggle value="f16" onChange={onChange} />);
  await userEvent.click(screen.getByRole("button", { name: "q4_0" }));
  expect(onChange).toHaveBeenCalledExactlyOnceWith("q4_0");
});
```

**Step 2: Run** → FAIL.

**Step 3: Implement** `KvTypeToggle.tsx`:

```tsx
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { KvType } from "@/lib/core";

const KV_OPTIONS: KvType[] = ["f16", "q8_0", "q4_0"];

export function KvTypeToggle({ value, onChange }: { value: KvType; onChange: (v: KvType) => void }) {
  return (
    <ToggleGroup
      type="single"
      value={value}
      onValueChange={(v) => { if (v) onChange(v as KvType); }}
      aria-label="KV cache type"
      className="justify-start"
    >
      {KV_OPTIONS.map((k) => (
        <ToggleGroupItem key={k} value={k} className="font-mono text-[12px]">
          {k}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
```
Then in `InstanceCard.tsx` replace the KV `<select>` block with `<KvTypeToggle value={instance.kvType} onChange={(kvType) => onChange({ kvType })} />` under its label.

**Step 4: Run** `npm test src/components/calculator` → PASS.

**Step 5: Commit** `git commit -am "feat(ui): segmented KV-type toggle"`

---

## Task 5: Slider controls for slots and context with live readouts

**Files:**
- Create: `src/components/calculator/SlotsSlider.tsx`, `src/components/calculator/ContextSlider.tsx`
- Modify: `src/components/calculator/InstanceCard.tsx` (replace slots `<input type=number>` and context `<select>`)
- Test: `src/components/calculator/sliders.test.tsx`

**Acceptance Criteria:**
- [ ] `SlotsSlider` renders a `Slider` with `min=1 max=16 step=1`, an accessible name "Slots (parallel)", and a monospace readout showing the current value next to the label.
- [ ] `ContextSlider` renders a `Slider` over the option **index** (`min=0 max=CTX_OPTIONS.length-1 step=1`) with an accessible name "Context per slot" and a readout showing `ctxLabel(value)` (e.g. `256K`).
- [ ] Moving `SlotsSlider` to N calls `onChange(N)`; moving `ContextSlider` calls `onChange(CTX_OPTIONS[index])` (a real token count, never a raw index).
- [ ] Keyboard: focusing a slider thumb and pressing ArrowRight increments the value (Radix default) and fires `onChange`.
- [ ] `InstanceCard` uses both sliders; the readouts update live as the value changes.
- [ ] No math in the components beyond index↔value mapping via `controls.ts` helpers; existing tests pass.

**Step 1: Write the failing test** `src/components/calculator/sliders.test.tsx`:

```tsx
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SlotsSlider } from "./SlotsSlider";
import { ContextSlider } from "./ContextSlider";

it("SlotsSlider shows the value and emits on keyboard increment", async () => {
  const onChange = vi.fn();
  render(<SlotsSlider value={4} onChange={onChange} />);
  expect(screen.getByText("4")).toBeInTheDocument();
  await userEvent.tab();
  await userEvent.keyboard("{ArrowRight}");
  expect(onChange).toHaveBeenCalledWith(5);
});

it("ContextSlider emits a token count and shows a human label", async () => {
  const onChange = vi.fn();
  render(<ContextSlider value={131072} onChange={onChange} />);
  expect(screen.getByText("128K")).toBeInTheDocument();
  await userEvent.tab();
  await userEvent.keyboard("{ArrowRight}");
  expect(onChange).toHaveBeenCalledWith(262144);
});
```

**Step 2: Run** → FAIL.

**Step 3: Implement** both components using `Slider` from `@/components/ui/slider`, `ctxIndex`/`ctxFromIndex`/`SLOTS_MIN`/`SLOTS_MAX` from `controls.ts`, and `ctxLabel` from `format.ts`. Example `ContextSlider`:

```tsx
import { Slider } from "@/components/ui/slider";
import { CTX_OPTIONS, ctxIndex, ctxFromIndex } from "@/lib/client/controls";
import { ctxLabel } from "@/lib/client/format";

export function ContextSlider({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between">
        <span className="text-[11px] uppercase tracking-wide text-dim">Context / slot</span>
        <span className="font-mono text-[12px] text-text">{ctxLabel(value)}</span>
      </div>
      <Slider
        aria-label="Context per slot"
        min={0}
        max={CTX_OPTIONS.length - 1}
        step={1}
        value={[ctxIndex(value)]}
        onValueChange={([i]) => onChange(ctxFromIndex(i))}
      />
    </div>
  );
}
```
Wire both into `InstanceCard` in place of the old slots number input and context select.

**Step 4: Run** `npm test src/components/calculator` → PASS.

**Step 5: Commit** `git commit -am "feat(ui): slider controls for slots and context"`

---

## Task 6: Switch controls for vision / prompt cache / thinking + enable

**Files:**
- Create: `src/components/calculator/InstanceToggle.tsx` (a labeled `Switch` row)
- Modify: `src/components/calculator/InstanceCard.tsx` (replace the three feature checkboxes and the enable checkbox)
- Test: `src/components/calculator/InstanceToggle.test.tsx`

**Acceptance Criteria:**
- [ ] `InstanceToggle` renders a `Switch` with an associated visible label; clicking the label toggles it (label `htmlFor`/`id` wired).
- [ ] It supports a `disabled` prop; when disabled it does not emit `onChange` and exposes `aria-disabled`.
- [ ] Vision toggle is disabled when the model lacks vision (same rule as today: `disabled={!model?.vision}`); prompt-cache and thinking are always enabled.
- [ ] The instance enable affordance is a `Switch` with accessible name `"{name} enabled"`; toggling it calls `onChange({ enabled })`.
- [ ] Toggling a feature calls `onChange` once with the boolean; no math; existing tests pass.

**Step 1: Write the failing test** `src/components/calculator/InstanceToggle.test.tsx`:

```tsx
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { InstanceToggle } from "./InstanceToggle";

it("toggles via the label and respects disabled", async () => {
  const onChange = vi.fn();
  const { rerender } = render(
    <InstanceToggle id="t1" label="thinking" checked={false} onChange={onChange} />,
  );
  await userEvent.click(screen.getByText("thinking"));
  expect(onChange).toHaveBeenCalledExactlyOnceWith(true);

  onChange.mockClear();
  rerender(<InstanceToggle id="t1" label="vision" checked={false} disabled onChange={onChange} />);
  await userEvent.click(screen.getByText("vision"));
  expect(onChange).not.toHaveBeenCalled();
});
```

**Step 2: Run** → FAIL.

**Step 3: Implement** `InstanceToggle.tsx` (label + `Switch` from `@/components/ui/switch`, wired by `id`). Replace in `InstanceCard`:
- the three feature `<label><input type=checkbox>` blocks with `InstanceToggle` rows (vision passes `disabled={!model?.vision}`);
- the header enable checkbox with a `Switch` whose `aria-label` is `` `${instance.name} enabled` ``.

**Step 4: Run** `npm test src/components/calculator` → PASS.

**Step 5: Commit** `git commit -am "feat(ui): switch controls for instance toggles"`

---

## Task 7: Collapsible instance card with summary header

**Files:**
- Modify: `src/components/calculator/InstanceCard.tsx` (restructure into header + `Collapsible` body)
- Modify: `src/app/page.tsx` (pass `onDuplicate`)
- Test: `src/components/calculator/InstanceCard.test.tsx`

**Acceptance Criteria:**
- [ ] The card header always shows: the enable `Switch`, the instance name, the total `GB` (from the `totalMiB` prop), the `SpeedEstimate` tok/s, a duplicate button, a remove button, and a collapse/expand trigger (chevron) with `aria-expanded`.
- [ ] The detail body (model, quant, KV toggle, sliders, feature toggles) is inside a `Collapsible`; it is **expanded by default** and hides when the trigger is activated.
- [ ] Collapse state is local component state — it is **not** written to the store or `Setup` (no schema/round-trip change).
- [ ] The duplicate button calls a new `onDuplicate` prop; `page.tsx` wires it to `duplicateInstance(i)`.
- [ ] The remove button still calls `onRemove`; the GB and tok/s in the header equal the values previously shown (no recomputation in the card).
- [ ] Disabled instances render with the existing dimmed affordance (`opacity-50`) **and** the enable Switch off (not color-only).
- [ ] Existing `calculator.test.tsx` and `offline.test.tsx` still pass.

**Step 1: Write the failing test** `src/components/calculator/InstanceCard.test.tsx`:

```tsx
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { InstanceCard } from "./InstanceCard";
import { builtinCatalogue, getModel } from "@/lib/core";
import type { InstanceConfig } from "@/lib/core";

const instance: InstanceConfig = {
  name: "agentic", modelId: "gemma-4-26b-a4b", quant: "Q4_K_XL",
  slots: 8, ctxPerSlot: 262144, kvType: "q4_0",
  vision: true, promptCache: false, thinking: true, enabled: true,
};
const model = getModel(builtinCatalogue, "gemma-4-26b-a4b");

function setup(extra = {}) {
  const props = { instance, model, catalogue: builtinCatalogue, totalMiB: 28301.49,
    tier: "unified-apu" as const, onChange: vi.fn(), onRemove: vi.fn(), onDuplicate: vi.fn(), ...extra };
  render(<InstanceCard {...props} />);
  return props;
}

it("shows GB and tok/s in the header and collapses the body", async () => {
  setup();
  expect(screen.getByText(/27\.6 GB/)).toBeInTheDocument();
  expect(screen.getByText(/tok\/s/)).toBeInTheDocument();
  const trigger = screen.getByRole("button", { name: /collapse|expand|details/i });
  expect(trigger).toHaveAttribute("aria-expanded", "true");
  await userEvent.click(trigger);
  expect(trigger).toHaveAttribute("aria-expanded", "false");
});

it("duplicates and removes via header actions", async () => {
  const props = setup();
  await userEvent.click(screen.getByRole("button", { name: /duplicate/i }));
  await userEvent.click(screen.getByRole("button", { name: /remove/i }));
  expect(props.onDuplicate).toHaveBeenCalledOnce();
  expect(props.onRemove).toHaveBeenCalledOnce();
});
```

**Step 2: Run** → FAIL.

**Step 3: Implement** the restructure: add `onDuplicate` to `Props`, wrap the detail grid in `Collapsible`/`CollapsibleTrigger`/`CollapsibleContent` (`@/components/ui/collapsible`) with a `useState(true)` open flag, build the header row (Switch + name + `gb(totalMiB)` + `SpeedEstimate` + duplicate `Button` with a `Copy` lucide icon + remove `Button` with an `X` icon + chevron trigger). Give every icon button an `aria-label` (`duplicate instance`, `remove instance`, `toggle details`). Pass `onDuplicate={() => duplicateInstance(i)}` from `page.tsx`.

**Step 4: Run** `npm test src/components/calculator` → PASS.

**Step 5: Commit** `git commit -am "feat(ui): collapsible instance card with summary header and duplicate"`

---

## Task 8: Global toolbar for budget, tier, presets, share/import, HF

**Files:**
- Create: `src/components/calculator/Toolbar.tsx`
- Create: `src/components/calculator/BudgetInput.tsx`
- Modify: `src/components/calculator/HardwareTierSelect.tsx` (use shadcn `Select`)
- Modify: `src/app/page.tsx` (mount `Toolbar`, remove the inline budget/preset markup)
- Test: `src/components/calculator/Toolbar.test.tsx`

**Acceptance Criteria:**
- [ ] `Toolbar` groups, in one bar: the budget input (number, MiB, labeled), `HardwareTierSelect`, the preset buttons (`presetNames` → shadcn `Button` variant outline), `ShareImportControls`, and `HfImportDialog`.
- [ ] `BudgetInput` reads `setup.budgetMiB` and calls `setBudget`; it has a visible label "Memory budget" and a monospace field.
- [ ] `HardwareTierSelect` renders a shadcn `Select` (not a raw `<select>`) with the three tier labels; selecting persists via `setHardwareTier` (unchanged behavior).
- [ ] On narrow viewports the toolbar wraps to multiple rows (uses `flex-wrap`), no horizontal scroll.
- [ ] The toolbar renders all five control groups; a test asserts the budget label, a preset button, and the tier select are present.
- [ ] `offline.test.tsx` still passes (HF/share controls degrade, never block).

**Step 1: Write the failing test** `src/components/calculator/Toolbar.test.tsx`:

```tsx
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { Toolbar } from "./Toolbar";

it("groups the global controls", () => {
  render(<Toolbar />);
  expect(screen.getByLabelText(/memory budget/i)).toBeInTheDocument();
  expect(screen.getByText("Current frame")).toBeInTheDocument(); // a preset name
  expect(screen.getByRole("combobox", { name: /hardware tier/i })).toBeInTheDocument();
});
```
(If the default preset name differs, use the first entry of `presetNames`.)

**Step 2: Run** → FAIL.

**Step 3: Implement** `BudgetInput`, convert `HardwareTierSelect` to shadcn `Select` (give it `aria-label="Hardware tier"`), and assemble `Toolbar`. The toolbar uses `useSetup` for budget/presets directly (it is a client component). Remove the now-duplicated budget/preset markup from `page.tsx` and render `<Toolbar />` under the header.

**Step 4: Run** `npm test src/components/calculator && npm test src/components/calculator/offline.test.tsx` → PASS.

**Step 5: Commit** `git commit -am "feat(ui): global toolbar for budget, tier, presets, share, import"`

---

## Task 9: Sticky verdict panel + scrollable instance column + responsive layout

**Files:**
- Modify: `src/app/page.tsx` (recompose the page body)
- Create: `src/components/calculator/VerdictPanel.tsx` (BudgetBar + Summary, made sticky)
- Test: `src/components/calculator/layout.test.tsx`

**Acceptance Criteria:**
- [ ] Page structure becomes: `<header>` → `<Toolbar/>` → a two-column region on `lg`: left = scrollable instance list + "Add instance", right = `VerdictPanel` (BudgetBar + Summary) that is `lg:sticky lg:top-…` so it stays visible while the instance list scrolls.
- [ ] On `< lg` the layout is a single column; the verdict panel is `sticky top-0 z-…` so the bar/summary stay visible while scrolling instances on mobile.
- [ ] `WarningList` renders inside/above the verdict panel (always visible, not buried).
- [ ] `VerdictPanel` receives already-computed `rows`/`usedMiB`/`freeMiB`/`budgetMiB`/`overBudget` props — it computes nothing.
- [ ] Spacing uses a consistent scale (standardize on Tailwind `gap-4`/`p-4`/`p-6`; remove the ad-hoc `mb-3.5`/`py-1.5` arbitrary values where a scale step fits).
- [ ] A test renders `VerdictPanel` with core output and asserts the used/budget text appears; `offline.test.tsx` and `calculator.test.tsx` still pass.

**Step 1: Write the failing test** `src/components/calculator/layout.test.tsx`:

```tsx
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { VerdictPanel } from "./VerdictPanel";
import { builtinCatalogue, computeSetup } from "@/lib/core";
import type { Setup } from "@/lib/core";

const setup: Setup = {
  version: 1, budgetMiB: 32000,
  instances: [{ name: "a", modelId: "gemma-4-26b-a4b", quant: "Q4_K_XL", slots: 1, ctxPerSlot: 8192,
    kvType: "q4_0", vision: false, promptCache: true, thinking: false, enabled: true }],
};

it("VerdictPanel renders the verdict from core output", () => {
  const r = computeSetup(setup, builtinCatalogue);
  render(<VerdictPanel rows={r.rows} usedMiB={r.usedMiB} freeMiB={r.freeMiB} budgetMiB={setup.budgetMiB} overBudget={r.overBudget} warnings={[]} />);
  expect(screen.getByText(/used of/)).toBeInTheDocument();
  expect(screen.getByRole("img")).toBeInTheDocument(); // the budget bar
});
```

**Step 2: Run** → FAIL.

**Step 3: Implement** `VerdictPanel` (composes `WarningList` + `BudgetBar` + `Summary` from props) and recompose `page.tsx`:

```tsx
<main className="grid grid-cols-1 gap-6 px-6 py-5 lg:grid-cols-[1fr_minmax(340px,400px)]">
  <section className="flex flex-col gap-4">
    {instances.map(/* InstanceCard */)}
    <AddInstanceButton />
  </section>
  <aside className="lg:sticky lg:top-4 lg:self-start">
    <VerdictPanel {...verdictProps} />
    {/* Output tabs added in Task 10 */}
  </aside>
</main>
```
Keep all `compute*`/`warnings`/`generateForBackend` calls in `page.tsx` exactly as they are — only the JSX arrangement changes.

**Step 4: Run** `npm test src/components/calculator` → PASS; manual check `npm run dev` at `:8462` that the panel sticks while scrolling instances.

**Step 5: Commit** `git commit -am "feat(ui): sticky verdict panel and responsive layout"`

---

## Task 10: Tabbed output — Breakdown vs Commands

**Files:**
- Create: `src/components/calculator/OutputTabs.tsx`
- Modify: `src/app/page.tsx` (replace the stacked Breakdown + FlagOutput with `OutputTabs`)
- Test: `src/components/calculator/OutputTabs.test.tsx`

**Acceptance Criteria:**
- [ ] `OutputTabs` renders shadcn `Tabs` with two tabs: "Breakdown" (the `Breakdown` table) and "Commands" (the `FlagOutput`).
- [ ] "Breakdown" is the default selected tab; both tab triggers are keyboard-navigable (Radix roving tabindex).
- [ ] Switching to "Commands" shows the `llama-server` command and hides the table; switching back restores it.
- [ ] `OutputTabs` receives `rows` and `command` as props and computes nothing.
- [ ] `FlagOutput`'s copy button still works (unchanged); `calculator.test.tsx` Breakdown assertions still pass (querying within the default tab).

**Step 1: Write the failing test** `src/components/calculator/OutputTabs.test.tsx`:

```tsx
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { OutputTabs } from "./OutputTabs";
import { builtinCatalogue, computeSetup, generateForBackend } from "@/lib/core";
import type { Setup } from "@/lib/core";

const setup: Setup = {
  version: 1, budgetMiB: 32000,
  instances: [{ name: "a", modelId: "gemma-4-26b-a4b", quant: "Q4_K_XL", slots: 1, ctxPerSlot: 8192,
    kvType: "q4_0", vision: false, promptCache: true, thinking: false, enabled: true }],
};

it("shows Breakdown by default and switches to Commands", async () => {
  const rows = computeSetup(setup, builtinCatalogue).rows;
  const command = generateForBackend(setup, builtinCatalogue);
  render(<OutputTabs rows={rows} command={command} />);
  expect(screen.getByText("KV+compute*")).toBeVisible();
  await userEvent.click(screen.getByRole("tab", { name: /commands/i }));
  expect(screen.getByText(/llama-server/)).toBeVisible();
});
```

**Step 2: Run** → FAIL.

**Step 3: Implement** `OutputTabs` with `Tabs`/`TabsList`/`TabsTrigger`/`TabsContent` from `@/components/ui/tabs`, defaulting to `breakdown`. Replace the stacked output block in `page.tsx` with `<OutputTabs rows={result.rows} command={command} />` inside the `<aside>` (under the verdict panel).

**Step 4: Run** `npm test src/components/calculator` → PASS.

**Step 5: Commit** `git commit -am "feat(ui): tabbed Breakdown/Commands output"`

---

## Task 11: Accessibility + visual polish pass

**Files:**
- Modify: `src/app/globals.css` (focus-visible ring + reduced-motion rules)
- Modify: `src/components/calculator/BudgetBar.tsx` (gate the width transition on motion preference)
- Modify: `src/components/calculator/SpeedEstimate.tsx` (wrap the marker in a shadcn `Tooltip`)
- Modify: `src/components/catalogue/HfImportDialog.tsx` (disabled state → shadcn `Tooltip` "Available when the backend is running")
- Test: `src/components/calculator/a11y.test.tsx`

**Acceptance Criteria:**
- [ ] `globals.css` adds a global `:focus-visible` outline using `var(--accent)` so every interactive control shows a visible keyboard focus ring.
- [ ] `globals.css` adds `@media (prefers-reduced-motion: reduce)` that disables transitions/animations (bar width, collapsible) — and `BudgetBar`'s `transition-[width]` is wrapped so it does not animate under that preference (e.g. `motion-reduce:transition-none`).
- [ ] The tok/s estimate uses a `Tooltip` ("rough estimate, not a benchmark") reachable on focus, not only `title`; the `≈` glyph remains (not color-only).
- [ ] The disabled HF import control shows a `Tooltip` explaining why it is disabled when `hfImport` is false.
- [ ] Over/under-budget remains conveyed by text ("OVER by X GB" / "free"), never color alone (assert the text is present, regression).
- [ ] A test asserts: the budget bar has `motion-reduce:transition-none` (or the reduced-motion class), and the estimate exposes an accessible description/tooltip text.

**Step 1: Write the failing test** `src/components/calculator/a11y.test.tsx`:

```tsx
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { BudgetBar } from "./BudgetBar";
import { builtinCatalogue, computeSetup } from "@/lib/core";
import type { Setup } from "@/lib/core";

const setup: Setup = {
  version: 1, budgetMiB: 32000,
  instances: [{ name: "a", modelId: "gemma-4-26b-a4b", quant: "Q4_K_XL", slots: 1, ctxPerSlot: 8192,
    kvType: "q4_0", vision: false, promptCache: true, thinking: false, enabled: true }],
};

it("budget bar segments opt out of motion under reduced-motion", () => {
  const r = computeSetup(setup, builtinCatalogue);
  const { container } = render(<BudgetBar rows={r.rows} budgetMiB={setup.budgetMiB} usedMiB={r.usedMiB} />);
  expect(container.querySelector(".motion-reduce\\:transition-none")).not.toBeNull();
});
```

**Step 2: Run** → FAIL.

**Step 3: Implement** the focus-visible + reduced-motion CSS, add `motion-reduce:transition-none` to the bar segment, swap `SpeedEstimate`/`HfImportDialog` `title` hints for shadcn `Tooltip` (keep a `title` fallback if cheap).

**Step 4: Run** `npm test src/components/calculator` → PASS.

**Step 5: Commit** `git commit -am "feat(ui): focus rings, reduced-motion, tooltips for estimate and disabled features"`

---

## Task 12: Verify, build, container check

**Acceptance Criteria:**
- [ ] `npm test` is fully green (all existing + new component tests).
- [ ] `npm run lint` is clean and `npx tsc --noEmit` reports no errors.
- [ ] `npm run build` succeeds (standalone output).
- [ ] `npm run start` serves the app on `:8462`; manual check: sliders/toggles/switches operate by mouse and keyboard, the instance card collapses, the verdict panel stays stuck while scrolling instances, and the output tabs switch.
- [ ] `docker compose up --build` serves the calculator; `curl` on the mapped host port returns `200`; the calculator computes with the network blocked (offline still works).
- [ ] No file under `src/lib/core` changed across the whole branch (verify with `git diff --name-only main -- src/lib/core` → empty).

**Steps:**

```bash
npm test && npm run lint && npx tsc --noEmit && npm run build
npm run start &   # serves on 8462
curl -s -o /dev/null -w "%{http_code}" localhost:8462   # expect 200
kill %1
# container check (curl the port docker-compose maps to the host):
docker compose up --build -d
curl -s -o /dev/null -w "%{http_code}" localhost:8462    # if compose maps 3000, curl 3000 and note it
docker compose down
git diff --name-only main -- src/lib/core   # expect: (empty)
```
Commit any doc/lint fixes: `git commit -am "test: verify UX refactor end-to-end"`.

---

## Out of scope (not this plan)

- Any change to memory math, flags, warnings, the estimate model, or the catalogue (`src/lib/core` is frozen here).
- Persisting collapse/expand or active-tab state into `Setup`/share links (would touch the core schema and round-trip — see open question).
- New presets, new models, or new hardware tiers.
- A standalone DESIGN-SYSTEM.md or a full design-token overhaul beyond the shadcn bridge.
- Light theme / theme switching.
- Multi-GPU or any modeling change (PRD non-goals stand).

---

## Open questions / decisions encoded

1. **shadcn vs hand-rolled → shadcn (decision (a)).** Accessible Slider/Switch/Tabs/Tooltip/Collapsible/Select/Dialog for free outweighs the added Radix/cva/clsx/tailwind-merge/lucide-react dependencies; primitives are restyled onto the existing tokens via the bridge, and the budget bar stays hand-rolled flex.
2. **Collapse + active-tab state are ephemeral**, kept in local component state so the `Setup` schema and R10/R19 round-trip are untouched. If product wants "share my expanded view", that is a follow-up that must extend the core schema and is explicitly out of scope here.
3. **Docker port:** `package.json` runs on **8462**; the foundation `docker-compose.yml` may still map `3000:3000`. Verification curls the actually-mapped port and notes the discrepancy rather than silently editing compose (out of scope). If the team wants compose aligned to 8462, that is a one-line follow-up.
4. **Duplicate naming:** the duplicated instance copies the source config verbatim (same name). Auto-suffixing names (" copy") was considered and deferred as noise; names are free-text and need not be unique.
5. **Context slider granularity:** the slider snaps across the existing 8 power-of-two options (2048…262144) rather than allowing arbitrary token counts, preserving today's behavior and the calibration anchors. A free-entry context field was rejected to avoid implying unsupported precision.

---

## Execution Handoff

Plan saved to `docs/plans/2026-06-19-ux-controls-and-layout.md`. Choose execution:

1. **Subagent-Driven (this session)** — fresh subagent per task, review between tasks (REQUIRED SUB-SKILL: superpowers:subagent-driven-development).
2. **Parallel Subagent-Driven (this session)** — Task 1 (foundation) must land first; Tasks 2 and 3 are then independent; Tasks 4–6 depend on 1+3 and touch `InstanceCard` so serialize them; Task 7 depends on 4–6; Tasks 8–11 depend on 7; Task 12 is last (REQUIRED SUB-SKILL: superpowers:dispatching-parallel-agents).
3. **Parallel Session (separate)** — new session in a worktree (REQUIRED SUB-SKILL: superpowers:executing-plans).
