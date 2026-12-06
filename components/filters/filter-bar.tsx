"use client";

import { useRef, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Loader2, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MultiSelect, type Option } from "@/components/shared/multi-select";
import { SavedViewsMenu, type SavedView } from "@/components/filters/saved-views-menu";
import { useLookups } from "@/components/providers/lookups-provider";
import {
  APPLICATION_STATUSES,
  COMPANY_PRIORITIES,
  COMPANY_SIZES,
  COMPANY_SIZE_LABELS,
  PRIORITY_LABELS,
  STATUS_LABELS,
  WORK_MODES,
  WORK_MODE_LABELS,
  type SavedViewPage,
} from "@/lib/constants";
import {
  activeFilterCount,
  filtersToSearchParams,
  parseFilters,
  type Filters,
} from "@/lib/filters";

const toOptions = <T extends string>(values: readonly T[], labels?: Record<T, string>): Option[] =>
  values.map((v) => ({ value: v, label: labels ? labels[v] : v }));

/**
 * Combinable filters stored in the URL. Shared by Companies, Applications and
 * the Pipeline; every change replaces the URL and the server re-renders.
 */
export function FilterBar({
  page,
  savedViews,
  searchPlaceholder = "Search companies, roles…",
}: {
  page: SavedViewPage;
  savedViews: SavedView[];
  searchPlaceholder?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const lookups = useLookups();
  const [pending, startTransition] = useTransition();
  const debounce = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const filters = parseFilters(new URLSearchParams(searchParams.toString()));
  const active = activeFilterCount(filters);

  const apply = (next: Filters) => {
    const params = filtersToSearchParams(next, new URLSearchParams(searchParams.toString()));
    params.delete("page");
    const qs = params.toString();
    startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  };
  const set = <K extends keyof Filters>(key: K, value: Filters[K]) =>
    apply({ ...filters, [key]: value });

  const resumeOptions: Option[] = [
    ...lookups.resumes.map((r) => ({ value: r.id, label: r.name })),
    { value: "none", label: "No resume attached" },
  ];

  return (
    <div className="mb-4 grid gap-2" role="search" aria-label="Filters">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-64">
          <Search
            className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            key={filters.q}
            type="search"
            aria-label="Search"
            placeholder={searchPlaceholder}
            defaultValue={filters.q}
            className="h-8 pl-8"
            onChange={(e) => {
              const value = e.target.value;
              clearTimeout(debounce.current);
              debounce.current = setTimeout(() => set("q", value.trim()), 300);
            }}
          />
        </div>
        <MultiSelect
          label="Industry"
          options={toOptions(lookups.domains)}
          value={filters.domain}
          onChange={(v) => set("domain", v)}
        />
        <MultiSelect
          label="Location"
          options={toOptions(lookups.locations)}
          value={filters.location}
          onChange={(v) => set("location", v)}
        />
        <MultiSelect
          label="Work mode"
          options={toOptions(WORK_MODES, WORK_MODE_LABELS)}
          value={filters.mode}
          onChange={(v) => set("mode", v as Filters["mode"])}
        />
        <MultiSelect
          label="Status"
          options={toOptions(APPLICATION_STATUSES, STATUS_LABELS)}
          value={filters.status}
          onChange={(v) => set("status", v as Filters["status"])}
        />
        <MultiSelect
          label="Size"
          options={toOptions(COMPANY_SIZES, COMPANY_SIZE_LABELS)}
          value={filters.size}
          onChange={(v) => set("size", v as Filters["size"])}
        />
        <MultiSelect
          label="Priority"
          options={toOptions(COMPANY_PRIORITIES, PRIORITY_LABELS)}
          value={filters.priority}
          onChange={(v) => set("priority", v as Filters["priority"])}
        />
        {lookups.tags.length > 0 ? (
          <MultiSelect
            label="Tags"
            options={toOptions(lookups.tags)}
            value={filters.tag}
            onChange={(v) => set("tag", v)}
          />
        ) : null}
        <MultiSelect
          label="Resume"
          options={resumeOptions}
          value={filters.resume}
          onChange={(v) => set("resume", v)}
        />
        <div className="flex items-center gap-1">
          <Label htmlFor="filter-from" className="text-xs text-muted-foreground">
            Applied
          </Label>
          <Input
            id="filter-from"
            type="date"
            aria-label="Applied from"
            className="h-8 w-36"
            value={filters.from}
            max={filters.to || undefined}
            onChange={(e) => set("from", e.target.value)}
          />
          <span className="text-xs text-muted-foreground" aria-hidden>
            –
          </span>
          <Input
            id="filter-to"
            type="date"
            aria-label="Applied until"
            className="h-8 w-36"
            value={filters.to}
            min={filters.from || undefined}
            onChange={(e) => set("to", e.target.value)}
          />
        </div>
        {active > 0 ? (
          <Button variant="ghost" size="sm" className="h-8" onClick={() => apply(parseFilters({}))}>
            <X className="size-3.5" aria-hidden /> Clear ({active})
          </Button>
        ) : null}
        {pending ? (
          <Loader2
            className="size-4 animate-spin text-muted-foreground"
            aria-label="Updating results"
          />
        ) : null}
        <div className="ml-auto">
          <SavedViewsMenu page={page} views={savedViews} current={filters} />
        </div>
      </div>
    </div>
  );
}
