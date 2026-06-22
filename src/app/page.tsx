"use client";

import {
  computeInstance,
  computeSetup,
  generateForBackend,
  getModel,
  presetNames,
  warnings,
} from "@/lib/core";
import { useSetup } from "@/hooks/useSetup";
import { useCatalogue } from "@/hooks/useCatalogue";
import { BudgetBar } from "@/components/calculator/BudgetBar";
import { Summary } from "@/components/calculator/Summary";
import { Breakdown } from "@/components/calculator/Breakdown";
import { WarningList } from "@/components/calculator/WarningList";
import { FlagOutput } from "@/components/calculator/FlagOutput";
import { InstanceCard } from "@/components/calculator/InstanceCard";
import { ShareImportControls } from "@/components/calculator/ShareImportControls";
import { HardwareTierSelect } from "@/components/calculator/HardwareTierSelect";
import { DEFAULT_HARDWARE_TIER } from "@/lib/client/tier";
import { HfImportDialog } from "@/components/catalogue/HfImportDialog";

export default function Home() {
  const { setup, setBudget, addInstance, removeInstance, updateInstance, duplicateInstance, loadPreset } =
    useSetup();
  const catalogue = useCatalogue((s) => s.catalogue);

  // All numbers come from lib/core — never computed in this component.
  const result = computeSetup(setup, catalogue);
  const warningList = warnings(setup, catalogue);
  const command = generateForBackend(setup, catalogue);

  return (
    <div>
      <header className="border-b border-border px-6 py-4">
        <h1 className="text-[17px] font-semibold">vramculus</h1>
        <p className="mt-1 text-[12.5px] text-dim">
          Will your local-LLM setup fit in memory? Weights are exact file sizes; KV+compute is
          calibrated to a measured anchor — treat it as an estimate.
        </p>
      </header>

      <div className="grid min-h-[calc(100vh-72px)] grid-cols-1 lg:grid-cols-[minmax(360px,420px)_1fr]">
        {/* Controls */}
        <div className="overflow-y-auto border-border px-6 py-5 lg:border-r">
          <div className="mb-3.5 flex items-center gap-2.5">
            <label className="text-[12px] text-dim" htmlFor="budget">
              Memory budget
            </label>
            <input
              id="budget"
              type="number"
              step={1024}
              value={setup.budgetMiB}
              onChange={(e) => setBudget(Number(e.target.value) || 0)}
              className="w-24 rounded-md border border-border bg-panel-2 px-2 py-1.5 font-mono text-[13px]"
            />
            <span className="text-[12px] text-dim">MiB</span>
          </div>

          <HardwareTierSelect />

          <div className="mb-4 flex flex-wrap gap-1.5">
            {presetNames.map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => loadPreset(name)}
                className="rounded-md border border-border bg-panel-2 px-2.5 py-1.5 text-[12px] hover:border-accent hover:text-accent"
              >
                {name}
              </button>
            ))}
          </div>

          <ShareImportControls />
          <HfImportDialog />

          {setup.instances.map((instance, i) => {
            const model = getModel(catalogue, instance.modelId);
            const memory = computeInstance(instance, model);
            return (
              <InstanceCard
                key={i}
                instance={instance}
                model={model}
                catalogue={catalogue}
                totalMiB={memory.total.value}
                tier={setup.hardwareTier ?? DEFAULT_HARDWARE_TIER}
                onChange={(patch) => updateInstance(i, patch)}
                onRemove={() => removeInstance(i)}
                onDuplicate={() => duplicateInstance(i)}
              />
            );
          })}

          <button
            type="button"
            onClick={addInstance}
            className="mt-1 w-full rounded-lg border border-dashed border-border bg-panel-2 p-2.5 text-[13px] text-accent hover:border-accent"
          >
            + Add instance
          </button>
        </div>

        {/* Preview */}
        <div className="px-6 py-5">
          <WarningList warnings={warningList} />
          <BudgetBar rows={result.rows} budgetMiB={setup.budgetMiB} usedMiB={result.usedMiB} />
          <div className="mt-4">
            <Summary
              usedMiB={result.usedMiB}
              freeMiB={result.freeMiB}
              budgetMiB={setup.budgetMiB}
              overBudget={result.overBudget}
            />
          </div>
          <Breakdown rows={result.rows} />
          <div className="mt-5">
            <h3 className="mb-2 text-[12px] uppercase text-dim">llama-server commands</h3>
            <FlagOutput command={command} />
          </div>
        </div>
      </div>
    </div>
  );
}
