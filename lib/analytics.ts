/**
 * Pure helpers that shape the `analytics_summary` RPC result for charts.
 * The heavy aggregation happens in SQL; these only derive rates and fill gaps.
 */
import { addDaysISO } from "@/lib/format";
import type { ApplicationStatus, RoundType } from "@/lib/constants";

export type OutcomeGroup = {
  key: string | null;
  label: string;
  applied: number;
  responded: number;
  interviewed: number;
  offered: number;
};

export type AnalyticsSummary = {
  total: number;
  applied: number;
  funnel: { stage: ApplicationStatus; count: number }[];
  weekly: { week: string; count: number }[];
  by_resume: OutcomeGroup[];
  by_industry: OutcomeGroup[];
  by_source: OutcomeGroup[];
  by_work_mode: OutcomeGroup[];
  rounds: { round_type: RoundType; total: number; passed: number; failed: number }[];
  timing: {
    avg_days_to_response: number | null;
    responses_measured: number;
    avg_days_to_offer: number | null;
    offers_measured: number;
  };
};

/** n / d, or null when there's nothing to divide by. */
export function rate(n: number, d: number) {
  return d > 0 ? n / d : null;
}

/** Adds response / interview / offer rates (shares of applied) to each group. */
export function withRates<T extends OutcomeGroup>(groups: T[]) {
  return groups.map((g) => ({
    ...g,
    response_rate: rate(g.responded, g.applied),
    interview_rate: rate(g.interviewed, g.applied),
    offer_rate: rate(g.offered, g.applied),
  }));
}

/** Funnel with each stage's share of the first stage and conversion from the previous one. */
export function funnelSteps(funnel: AnalyticsSummary["funnel"]) {
  const top = funnel[0]?.count ?? 0;
  return funnel.map((s, i) => ({
    ...s,
    of_total: rate(s.count, top),
    from_previous: i === 0 ? null : rate(s.count, funnel[i - 1].count),
  }));
}

/** Monday (YYYY-MM-DD) of the week containing a date. */
export function weekStart(dateISO: string) {
  const dow = new Date(`${dateISO}T00:00:00Z`).getUTCDay();
  return addDaysISO(dateISO, -((dow + 6) % 7));
}

/**
 * Contiguous weekly series with zero-filled gaps. Spans the given range when
 * provided, otherwise the first to last week with data. Capped at 260 weeks.
 */
export function fillWeeks(
  rows: { week: string; count: number }[],
  from?: string | null,
  to?: string | null,
) {
  const byWeek = new Map(rows.map((r) => [r.week, r.count]));
  const sorted = [...byWeek.keys()].sort();
  const start = from ? weekStart(from) : sorted[0];
  const end = to ? weekStart(to) : sorted[sorted.length - 1];
  if (!start || !end || start > end) return [];
  const out: { week: string; count: number }[] = [];
  for (let w = start; w <= end && out.length < 260; w = addDaysISO(w, 7)) {
    out.push({ week: w, count: byWeek.get(w) ?? 0 });
  }
  return out;
}

/** Pass rate among decided rounds (passed + failed); pending/cancelled are excluded. */
export function passRate(r: { passed: number; failed: number }) {
  return rate(r.passed, r.passed + r.failed);
}

export const RANGE_PRESETS = [
  { value: "30d", label: "Last 30 days", days: 30 },
  { value: "90d", label: "Last 90 days", days: 90 },
  { value: "6m", label: "Last 6 months", days: 182 },
  { value: "1y", label: "Last 12 months", days: 365 },
  { value: "all", label: "All time", days: null },
] as const;

export type RangePreset = (typeof RANGE_PRESETS)[number]["value"] | "custom";

const ISO = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Resolves the analytics date range from search params. A custom from/to wins;
 * otherwise a preset (default 90 days) counted back from `today`.
 */
export function resolveRange(
  params: { range?: string; from?: string; to?: string },
  today: string,
) {
  const from = params.from && ISO.test(params.from) ? params.from : null;
  const to = params.to && ISO.test(params.to) ? params.to : null;
  if (from || to) {
    if (from && to && from > to) return { preset: "custom" as RangePreset, from: to, to: from };
    return { preset: "custom" as RangePreset, from, to };
  }
  const preset = RANGE_PRESETS.find((p) => p.value === params.range) ?? RANGE_PRESETS[1];
  return {
    preset: preset.value as RangePreset,
    from: preset.days === null ? null : addDaysISO(today, -(preset.days - 1)),
    to: preset.days === null ? null : today,
  };
}
