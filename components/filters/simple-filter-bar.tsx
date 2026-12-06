"use client";

import { useRef, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Loader2, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MultiSelect, type Option } from "@/components/shared/multi-select";

export type FilterDef =
  | { kind: "multi"; key: string; label: string; options: Option[] }
  | { kind: "toggle"; key: string; label: string };

/**
 * Lightweight URL-synced filters (search, multi-selects, toggles, optional
 * date range). Multi-select values are comma-separated in the query string.
 */
export function SimpleFilterBar({
  filters,
  search,
  dateRange,
}: {
  filters: FilterDef[];
  search?: { placeholder: string };
  dateRange?: { label: string };
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const debounce = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const get = (k: string) => searchParams.get(k) ?? "";
  const getList = (k: string) => get(k).split(",").filter(Boolean);
  const keys = [
    ...filters.map((f) => f.key),
    ...(search ? ["q"] : []),
    ...(dateRange ? ["from", "to"] : []),
  ];
  const active = keys.filter((k) => searchParams.get(k)).length;

  const set = (k: string, v: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (v) params.set(k, v);
    else params.delete(k);
    const qs = params.toString();
    startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  };
  const clear = () => {
    const params = new URLSearchParams(searchParams.toString());
    keys.forEach((k) => params.delete(k));
    const qs = params.toString();
    startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  };

  return (
    <div className="mb-4 flex flex-wrap items-center gap-2" role="search" aria-label="Filters">
      {search ? (
        <div className="relative w-full sm:w-64">
          <Search
            className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            key={get("q")}
            type="search"
            aria-label="Search"
            placeholder={search.placeholder}
            defaultValue={get("q")}
            className="pl-8"
            onChange={(e) => {
              const v = e.target.value;
              clearTimeout(debounce.current);
              debounce.current = setTimeout(() => set("q", v.trim()), 300);
            }}
          />
        </div>
      ) : null}
      {filters.map((f) =>
        f.kind === "multi" ? (
          <MultiSelect
            key={f.key}
            label={f.label}
            options={f.options}
            value={getList(f.key)}
            onChange={(v) => set(f.key, v.join(","))}
          />
        ) : (
          <div key={f.key} className="flex items-center gap-2 rounded-md border px-3 py-1.5">
            <Checkbox
              id={`f-${f.key}`}
              checked={get(f.key) === "1"}
              onCheckedChange={(v) => set(f.key, v === true ? "1" : "")}
            />
            <Label htmlFor={`f-${f.key}`} className="text-sm font-normal">
              {f.label}
            </Label>
          </div>
        ),
      )}
      {dateRange ? (
        <div className="flex items-center gap-1 text-sm">
          <Label htmlFor="f-from" className="font-normal text-muted-foreground">
            {dateRange.label}
          </Label>
          <Input
            id="f-from"
            type="date"
            className="w-36"
            aria-label="From date"
            value={get("from")}
            onChange={(e) => set("from", e.target.value)}
          />
          <span aria-hidden>–</span>
          <Input
            id="f-to"
            type="date"
            className="w-36"
            aria-label="To date"
            value={get("to")}
            onChange={(e) => set("to", e.target.value)}
          />
        </div>
      ) : null}
      {active > 0 ? (
        <Button variant="ghost" size="sm" onClick={clear}>
          <X className="size-4" aria-hidden /> Clear ({active})
        </Button>
      ) : null}
      {pending ? (
        <Loader2 className="size-4 animate-spin text-muted-foreground" aria-label="Updating" />
      ) : null}
    </div>
  );
}
