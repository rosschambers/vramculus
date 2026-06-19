import { builtinCatalogue, getModel } from "@/lib/core";
import type { HardwareTier, InstanceConfig, KvType } from "@/lib/core";
import { ctxLabel, gb } from "@/lib/client/format";
import { SpeedEstimate } from "./SpeedEstimate";

const CTX_OPTIONS = [2048, 4096, 8192, 16384, 32768, 65536, 131072, 262144];
const KV_OPTIONS: KvType[] = ["f16", "q8_0", "q4_0"];

type Props = {
  instance: InstanceConfig;
  totalMiB: number;
  tier: HardwareTier;
  onChange: (patch: Partial<InstanceConfig>) => void;
  onRemove: () => void;
};

const fieldClass =
  "rounded-md border border-border bg-panel-2 px-2 py-1.5 font-mono text-[12.5px] text-text";
const labelClass = "text-[11px] uppercase tracking-wide text-dim";

export function InstanceCard({ instance, totalMiB, tier, onChange, onRemove }: Props) {
  const model = getModel(builtinCatalogue, instance.modelId);
  const quants = model ? Object.keys(model.quants) : [];

  return (
    <div className={`mb-3 rounded-lg border border-border bg-panel p-3.5 ${instance.enabled ? "" : "opacity-50"}`}>
      <div className="mb-2.5 flex items-center justify-between">
        <label className="flex items-center gap-1.5 text-[13.5px] font-semibold">
          <input
            type="checkbox"
            checked={instance.enabled}
            onChange={(e) => onChange({ enabled: e.target.checked })}
            aria-label={`${instance.name} enabled`}
          />
          {instance.name}
        </label>
        <span className="flex items-center gap-2">
          <SpeedEstimate model={model} quant={instance.quant} tier={tier} />
          <span className="font-mono text-[12.5px] text-accent">{gb(totalMiB)} GB</span>
          <button
            type="button"
            onClick={onRemove}
            title="remove instance"
            className="rounded border border-border px-1.5 text-[11px] text-dim hover:border-bad hover:text-bad"
          >
            ✕
          </button>
        </span>
      </div>

      <div className="grid grid-cols-2 gap-x-3 gap-y-2">
        <label className="col-span-2 flex flex-col gap-1">
          <span className={labelClass}>Model</span>
          <select
            className={fieldClass}
            value={instance.modelId}
            onChange={(e) => onChange({ modelId: e.target.value })}
          >
            {builtinCatalogue.map((m) => (
              <option key={m.id} value={m.id}>
                {m.displayName}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1">
          <span className={labelClass}>Quant</span>
          <select className={fieldClass} value={instance.quant} onChange={(e) => onChange({ quant: e.target.value })}>
            {quants.map((q) => (
              <option key={q} value={q}>
                {q}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1">
          <span className={labelClass}>KV cache type</span>
          <select
            className={fieldClass}
            value={instance.kvType}
            onChange={(e) => onChange({ kvType: e.target.value as KvType })}
          >
            {KV_OPTIONS.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1">
          <span className={labelClass}>Slots (parallel)</span>
          <input
            type="number"
            min={1}
            max={16}
            className={fieldClass}
            value={instance.slots}
            onChange={(e) => onChange({ slots: Number(e.target.value) })}
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className={labelClass}>Context / slot</span>
          <select
            className={fieldClass}
            value={instance.ctxPerSlot}
            onChange={(e) => onChange({ ctxPerSlot: Number(e.target.value) })}
          >
            {CTX_OPTIONS.map((c) => (
              <option key={c} value={c}>
                {ctxLabel(c)}
              </option>
            ))}
          </select>
        </label>

        <label className="flex items-center gap-1.5 text-[12px] text-dim">
          <input
            type="checkbox"
            checked={instance.vision}
            disabled={!model?.vision}
            onChange={(e) => onChange({ vision: e.target.checked })}
          />
          vision (mmproj)
        </label>
        <label className="flex items-center gap-1.5 text-[12px] text-dim">
          <input
            type="checkbox"
            checked={instance.promptCache}
            onChange={(e) => onChange({ promptCache: e.target.checked })}
          />
          prompt cache
        </label>
        <label className="flex items-center gap-1.5 text-[12px] text-dim">
          <input
            type="checkbox"
            checked={instance.thinking}
            onChange={(e) => onChange({ thinking: e.target.checked })}
          />
          thinking
        </label>
      </div>
    </div>
  );
}
