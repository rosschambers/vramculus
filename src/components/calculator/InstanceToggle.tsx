"use client";

import { Switch } from "@/components/ui/switch";

export function InstanceToggle({
  id,
  label,
  checked,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <Switch
        id={id}
        checked={checked}
        disabled={disabled}
        onCheckedChange={onChange}
        aria-label={label}
      />
      <label htmlFor={id} className="cursor-pointer text-[12px] text-dim">
        {label}
      </label>
    </div>
  );
}
