"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/** A Radix Select with an optional "None" entry; value "" means no selection. */
export function SelectField({
  id,
  value,
  onChange,
  options,
  placeholder = "Select…",
  allowNone = false,
  noneLabel = "None",
  invalid,
}: {
  id: string;
  value: string | null | undefined;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  placeholder?: string;
  allowNone?: boolean;
  noneLabel?: string;
  invalid?: boolean;
}) {
  return (
    <Select
      value={value || (allowNone ? "none" : "")}
      onValueChange={(v) => onChange(v === "none" ? "" : v)}
    >
      <SelectTrigger id={id} className="w-full" aria-invalid={invalid || undefined}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {allowNone ? <SelectItem value="none">{noneLabel}</SelectItem> : null}
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
