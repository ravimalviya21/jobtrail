import {
  APPLICATION_STATUSES,
  COMPANY_PRIORITIES,
  COMPANY_SIZES,
  WORK_MODES,
  type ApplicationStatus,
  type CompanyPriority,
  type CompanySize,
  type WorkMode,
} from "@/lib/constants";

/**
 * Filter state for Companies, Applications and the Pipeline. It lives in the
 * URL (so views are shareable/bookmarkable) as repeated params:
 *   ?q=pay&domain=Fintech&domain=SaaS&status=applied&from=2026-01-01
 */
export type Filters = {
  q: string;
  domain: string[];
  location: string[];
  mode: WorkMode[];
  size: CompanySize[];
  priority: CompanyPriority[];
  tag: string[];
  status: ApplicationStatus[];
  /** resume_version ids, or "none" for applications without a resume */
  resume: string[];
  from: string;
  to: string;
};

export const EMPTY_FILTERS: Filters = {
  q: "",
  domain: [],
  location: [],
  mode: [],
  size: [],
  priority: [],
  tag: [],
  status: [],
  resume: [],
  from: "",
  to: "",
};

export const FILTER_KEYS = Object.keys(EMPTY_FILTERS) as (keyof Filters)[];

type RawParams = URLSearchParams | Record<string, string | string[] | undefined>;

function getAll(params: RawParams, key: string): string[] {
  if (params instanceof URLSearchParams) return params.getAll(key);
  const v = params[key];
  if (v === undefined) return [];
  return Array.isArray(v) ? v : [v];
}

const clean = (values: string[], max = 50) =>
  Array.from(
    new Set(values.map((v) => v.trim()).filter((v) => v.length > 0 && v.length <= 200)),
  ).slice(0, max);

function oneOf<T extends string>(values: string[], allowed: readonly T[]): T[] {
  return clean(values).filter((v): v is T => (allowed as readonly string[]).includes(v));
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Parses (and sanitises) filters from URL search params. Unknown values are dropped. */
export function parseFilters(params: RawParams): Filters {
  const first = (k: string) => getAll(params, k)[0] ?? "";
  const from = first("from");
  const to = first("to");
  return {
    q: first("q").trim().slice(0, 100),
    domain: clean(getAll(params, "domain")),
    location: clean(getAll(params, "location")),
    mode: oneOf(getAll(params, "mode"), WORK_MODES),
    size: oneOf(getAll(params, "size"), COMPANY_SIZES),
    priority: oneOf(getAll(params, "priority"), COMPANY_PRIORITIES),
    tag: clean(getAll(params, "tag")),
    status: oneOf(getAll(params, "status"), APPLICATION_STATUSES),
    resume: clean(getAll(params, "resume")).filter((v) => v === "none" || UUID_RE.test(v)),
    from: DATE_RE.test(from) ? from : "",
    to: DATE_RE.test(to) ? to : "",
  };
}

/** Serialises filters to search params, omitting empty values. */
export function filtersToSearchParams(filters: Filters, base?: URLSearchParams): URLSearchParams {
  const out = new URLSearchParams(base);
  for (const key of FILTER_KEYS) out.delete(key);
  for (const key of FILTER_KEYS) {
    const value = filters[key];
    if (Array.isArray(value)) value.forEach((v) => out.append(key, v));
    else if (value) out.set(key, value);
  }
  return out;
}

/** Plain-object form for storing a saved view (jsonb). */
export function filtersToRecord(filters: Filters): Record<string, string | string[]> {
  const out: Record<string, string | string[]> = {};
  for (const key of FILTER_KEYS) {
    const value = filters[key];
    if (Array.isArray(value) ? value.length : value) out[key] = value;
  }
  return out;
}

export function activeFilterCount(filters: Filters): number {
  return FILTER_KEYS.reduce((n, key) => {
    const v = filters[key];
    return n + (Array.isArray(v) ? (v.length ? 1 : 0) : v ? 1 : 0);
  }, 0);
}

/** Filters that apply to company attributes. */
export function hasCompanyLevelFilters(f: Filters) {
  return f.domain.length > 0 || f.size.length > 0 || f.priority.length > 0 || f.tag.length > 0;
}

/** Filters that apply to application attributes. */
export function hasApplicationLevelFilters(f: Filters) {
  return (
    f.status.length > 0 ||
    f.mode.length > 0 ||
    f.resume.length > 0 ||
    Boolean(f.from) ||
    Boolean(f.to)
  );
}
