"use client";

import { computeInstance, computeSetup, generateForBackend, getModel, warnings } from "@/lib/core";
import { useSetup } from "@/hooks/useSetup";
import { useCatalogue } from "@/hooks/useCatalogue";
import { Button } from "@/components/ui/button";
import { InstanceCard } from "@/components/calculator/InstanceCard";
import { Toolbar } from "@/components/calculator/Toolbar";
import { VerdictPanel } from "@/components/calculator/VerdictPanel";
import { OutputTabs } from "@/components/calculator/OutputTabs";
import { DEFAULT_HARDWARE_TIER } from "@/lib/client/tier";

export default function Home() {
  const { setup, addInstance, removeInstance, updateInstance, duplicateInstance } = useSetup();
  const catalogue = useCatalogue((s) => s.catalogue);

  // All numbers come from lib/core — never computed in this component.
  const result = computeSetup(setup, catalogue);
  const warningList = warnings(setup, catalogue);
  const command = generateForBackend(setup, catalogue);
  const tier = setup.hardwareTier ?? DEFAULT_HARDWARE_TIER;

  return (
    <div className="flex flex-col">
      <header className="px-6 py-4">
        <h1 className="text-[17px] font-semibold">vramculus</h1>
        <p className="mt-1 text-[12.5px] text-dim">
          Will your local-LLM setup fit in memory? Weights are exact file sizes; KV+compute is
          calibrated to a measured anchor — treat it as an estimate.
        </p>
      </header>

      <Toolbar />

      <main className="grid grid-cols-1 gap-6 px-6 py-5 lg:grid-cols-[1fr_minmax(340px,400px)]">
        <section className="flex flex-col gap-4">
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
                tier={tier}
                onChange={(patch) => updateInstance(i, patch)}
                onRemove={() => removeInstance(i)}
                onDuplicate={() => duplicateInstance(i)}
              />
            );
          })}

          <Button
            variant="outline"
            onClick={addInstance}
            className="w-full border-dashed text-accent"
          >
            + Add instance
          </Button>
        </section>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-4 lg:self-start">
          <VerdictPanel
            rows={result.rows}
            usedMiB={result.usedMiB}
            freeMiB={result.freeMiB}
            budgetMiB={setup.budgetMiB}
            overBudget={result.overBudget}
            warnings={warningList}
          />
          <OutputTabs rows={result.rows} command={command} />
        </aside>
      </main>
    </div>
  );
}
