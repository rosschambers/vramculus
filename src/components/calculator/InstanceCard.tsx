"use client";

import { useId, useState } from "react";
import { ChevronDown, Copy, X } from "lucide-react";
import type { Catalogue, HardwareTier, InstanceConfig, ModelEntry } from "@/lib/core";
import { gb } from "@/lib/client/format";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { SpeedEstimate } from "./SpeedEstimate";
import { KvTypeToggle } from "./KvTypeToggle";
import { SlotsSlider } from "./SlotsSlider";
import { ContextSlider } from "./ContextSlider";
import { InstanceToggle } from "./InstanceToggle";

type Props = {
  instance: InstanceConfig;
  model: ModelEntry | undefined;
  catalogue: Catalogue;
  totalMiB: number;
  tier: HardwareTier;
  onChange: (patch: Partial<InstanceConfig>) => void;
  onRemove: () => void;
  onDuplicate: () => void;
};

const selectClass =
  "rounded-md border border-input bg-panel-2 px-2 py-1.5 font-mono text-[12.5px] text-text focus:outline-none focus:ring-2 focus:ring-ring";
const labelClass = "text-[11px] uppercase tracking-wide text-dim";

export function InstanceCard({
  instance,
  model,
  catalogue,
  totalMiB,
  tier,
  onChange,
  onRemove,
  onDuplicate,
}: Props) {
  const [open, setOpen] = useState(true);
  const baseId = useId();
  const quants = model ? Object.keys(model.quants) : [];

  return (
    <Collapsible
      open={open}
      onOpenChange={setOpen}
      className={`rounded-lg border border-border bg-panel ${instance.enabled ? "" : "opacity-50"}`}
    >
      <div className="flex items-center gap-2 p-3">
        <Switch
          checked={instance.enabled}
          onCheckedChange={(enabled) => onChange({ enabled })}
          aria-label={`${instance.name} enabled`}
        />
        <span className="min-w-0 flex-1 truncate text-[13.5px] font-semibold">{instance.name}</span>
        <SpeedEstimate model={model} quant={instance.quant} tier={tier} />
        <span className="font-mono text-[12.5px] text-accent">{gb(totalMiB)} GB</span>
        <Button variant="ghost" size="icon" className="h-7 w-7" aria-label="duplicate instance" onClick={onDuplicate}>
          <Copy />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7 hover:text-bad"
          aria-label="remove instance"
          onClick={onRemove}
        >
          <X />
        </Button>
        <CollapsibleTrigger asChild>
          <Button variant="ghost" size="icon" className="h-7 w-7" aria-label="toggle details">
            <ChevronDown className={open ? "rotate-180 transition-transform" : "transition-transform"} />
          </Button>
        </CollapsibleTrigger>
      </div>

      <CollapsibleContent>
        <div className="grid grid-cols-2 gap-x-3 gap-y-3 border-t border-border p-3">
          <label className="col-span-2 flex flex-col gap-1">
            <span className={labelClass}>Model</span>
            <select
              className={selectClass}
              value={instance.modelId}
              onChange={(e) => onChange({ modelId: e.target.value })}
            >
              {catalogue.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.displayName}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className={labelClass}>Quant</span>
            <select
              className={selectClass}
              value={instance.quant}
              onChange={(e) => onChange({ quant: e.target.value })}
            >
              {quants.map((q) => (
                <option key={q} value={q}>
                  {q}
                </option>
              ))}
            </select>
          </label>

          <div className="flex flex-col gap-1">
            <span className={labelClass}>KV cache type</span>
            <KvTypeToggle value={instance.kvType} onChange={(kvType) => onChange({ kvType })} />
          </div>

          <SlotsSlider value={instance.slots} onChange={(slots) => onChange({ slots })} />
          <ContextSlider value={instance.ctxPerSlot} onChange={(ctxPerSlot) => onChange({ ctxPerSlot })} />

          <div className="col-span-2 flex flex-wrap gap-x-5 gap-y-2 pt-1">
            <InstanceToggle
              id={`${baseId}-vision`}
              label="vision"
              checked={instance.vision}
              disabled={!model?.vision}
              onChange={(vision) => onChange({ vision })}
            />
            <InstanceToggle
              id={`${baseId}-cache`}
              label="prompt cache"
              checked={instance.promptCache}
              onChange={(promptCache) => onChange({ promptCache })}
            />
            <InstanceToggle
              id={`${baseId}-thinking`}
              label="thinking"
              checked={instance.thinking}
              onChange={(thinking) => onChange({ thinking })}
            />
          </div>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
