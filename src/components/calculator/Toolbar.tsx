"use client";

import { useSetup } from "@/hooks/useSetup";
import { presetNames } from "@/lib/core";
import { Button } from "@/components/ui/button";
import { BudgetInput } from "./BudgetInput";
import { HardwareTierSelect } from "./HardwareTierSelect";
import { ShareImportControls } from "./ShareImportControls";
import { ModelBrowserDialog } from "@/components/catalogue/ModelBrowserDialog";

export function Toolbar() {
  const loadPreset = useSetup((s) => s.loadPreset);

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-border px-6 py-3">
      <BudgetInput />
      <HardwareTierSelect />
      <div className="flex flex-wrap gap-1.5">
        {presetNames.map((name) => (
          <Button key={name} variant="outline" size="sm" onClick={() => loadPreset(name)}>
            {name}
          </Button>
        ))}
      </div>
      <div className="ml-auto flex flex-wrap items-center gap-3">
        <ShareImportControls />
        <ModelBrowserDialog />
      </div>
    </div>
  );
}
