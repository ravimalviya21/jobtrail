"use client";

import { useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/form/select-field";
import { RANGE_PRESETS, type RangePreset } from "@/lib/analytics";

/** Date-range selector for analytics, stored in the URL (?range= or ?from=&to=). */
export function RangePicker({
  preset,
  from,
  to,
}: {
  preset: RangePreset;
  from: string | null;
  to: string | null;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();

  const push = (mutate: (p: URLSearchParams) => void) => {
    const p = new URLSearchParams(searchParams.toString());
    mutate(p);
    const qs = p.toString();
    startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  };

  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Date range">
      <div className="w-44">
        <SelectField
          id="range"
          value={preset}
          onChange={(v) =>
            push((p) => {
              p.delete("from");
              p.delete("to");
              if (v === "custom") {
                p.set("from", from ?? "");
                p.set("to", to ?? "");
              } else p.set("range", v);
            })
          }
          options={[
            ...RANGE_PRESETS.map((r) => ({ value: r.value, label: r.label })),
            { value: "custom", label: "Custom range" },
          ]}
        />
      </div>
      <Input
        type="date"
        aria-label="From"
        className="w-38"
        value={from ?? ""}
        onChange={(e) =>
          push((p) => {
            p.delete("range");
            p.set("from", e.target.value);
            if (to) p.set("to", to);
          })
        }
      />
      <span aria-hidden>–</span>
      <Input
        type="date"
        aria-label="To"
        className="w-38"
        value={to ?? ""}
        onChange={(e) =>
          push((p) => {
            p.delete("range");
            p.set("to", e.target.value);
            if (from) p.set("from", from);
          })
        }
      />
      {pending ? (
        <Loader2 className="size-4 animate-spin text-muted-foreground" aria-label="Updating" />
      ) : null}
    </div>
  );
}
