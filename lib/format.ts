/** Formatting helpers. Plain dates (YYYY-MM-DD) are timezone-free and formatted as UTC. */

const dateOnlyFmt = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export function formatDateOnly(value: string | null | undefined) {
  if (!value) return "—";
  const d = new Date(`${value.slice(0, 10)}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? value : dateOnlyFmt.format(d);
}

/** Today's date (YYYY-MM-DD) in the given timezone (defaults to the runtime's). */
export function todayISO(timeZone?: string) {
  return new Date().toLocaleDateString("en-CA", timeZone ? { timeZone } : undefined);
}

export function addDaysISO(dateISO: string, days: number) {
  const d = new Date(`${dateISO}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Whole days elapsed since a timestamp. */
export function daysSince(iso: string | null | undefined, now = Date.now()) {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  return Number.isNaN(t) ? null : Math.max(0, Math.floor((now - t) / 86_400_000));
}

export function formatMoney(value: number, currency: string) {
  try {
    return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
      style: "currency",
      currency,
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(value);
  } catch {
    return `${currency} ${value}`;
  }
}

export function formatSalary(min: number | null, max: number | null, currency: string) {
  if (min == null && max == null) return "—";
  if (min != null && max != null)
    return `${formatMoney(min, currency)} – ${formatMoney(max, currency)}`;
  return min != null ? `${formatMoney(min, currency)}+` : `up to ${formatMoney(max!, currency)}`;
}

export function formatPercent(value: number | null | undefined, digits = 0) {
  if (value == null || !Number.isFinite(value)) return "—";
  return `${(value * 100).toFixed(digits)}%`;
}

export function pluralize(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}
