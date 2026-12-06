type Param = string | string[] | undefined;

/** Parses a comma list from a search param, keeping only allowed values. */
export function listParam<T extends string>(value: Param, allowed?: readonly T[]): T[] {
  const raw = (Array.isArray(value) ? value.join(",") : (value ?? "")).split(",").filter(Boolean);
  return (allowed ? raw.filter((v) => (allowed as readonly string[]).includes(v)) : raw) as T[];
}

export function stringParam(value: Param) {
  const v = Array.isArray(value) ? value[0] : value;
  return v?.trim() || "";
}

/** YYYY-MM-DD or "". */
export function dateParam(value: Param) {
  const v = stringParam(value);
  return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "";
}

export const isUuid = (v: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
