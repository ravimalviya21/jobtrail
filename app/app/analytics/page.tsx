import type { Metadata } from "next";
import { BarChart3 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ChartCard } from "@/components/analytics/chart-card";
import {
  FunnelChart,
  PassRateChart,
  RateBars,
  WeeklyLine,
  type RateRow,
} from "@/components/analytics/charts";
import { RangePicker } from "@/components/analytics/range-picker";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import {
  fillWeeks,
  funnelSteps,
  passRate,
  resolveRange,
  withRates,
  type AnalyticsSummary,
  type OutcomeGroup,
} from "@/lib/analytics";
import {
  JOB_SOURCE_LABELS,
  ROUND_TYPE_LABELS,
  STATUS_LABELS,
  WORK_MODE_LABELS,
  type JobSource,
  type WorkMode,
} from "@/lib/constants";
import { formatDateOnly, formatPercent, todayISO } from "@/lib/format";
import { stringParam } from "@/lib/search-params";
import { createClient } from "@/lib/supabase/server";
import { getUserTimeZone } from "@/lib/timezone";

export const metadata: Metadata = { title: "Analytics" };

const shortDate = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

function rateTable(rows: RateRow[], first: string) {
  return {
    head: [
      first,
      "Applied",
      "Responses",
      "Response rate",
      "Interviews",
      "Interview rate",
      "Offers",
    ],
    rows: rows.map((r) => [
      r.label,
      r.applied,
      r.responded,
      formatPercent(r.response_rate),
      r.interviewed,
      formatPercent(r.interview_rate),
      r.offered,
    ]),
  };
}

function relabel(groups: OutcomeGroup[], labels: Record<string, string>) {
  return groups.map((g) => ({
    ...g,
    label: labels[g.label] ?? (g.label === "unspecified" ? "Not set" : g.label),
  }));
}

export default async function AnalyticsPage({ searchParams }: PageProps<"/app/analytics">) {
  const sp = await searchParams;
  const timeZone = await getUserTimeZone();
  const range = resolveRange(
    { range: stringParam(sp.range), from: stringParam(sp.from), to: stringParam(sp.to) },
    todayISO(timeZone),
  );
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("analytics_summary", {
    p_from: range.from ?? undefined,
    p_to: range.to ?? undefined,
  });
  if (error) throw error;
  const s = data as unknown as AnalyticsSummary;

  const header = (
    <PageHeader
      title="Analytics"
      description={
        range.from || range.to
          ? `Applications dated ${range.from ? formatDateOnly(range.from) : "the start"} – ${range.to ? formatDateOnly(range.to) : "today"}.`
          : "All applications."
      }
      actions={<RangePicker preset={range.preset} from={range.from} to={range.to} />}
    />
  );

  if (s.total === 0) {
    return (
      <>
        {header}
        <EmptyState
          icon={BarChart3}
          title="No applications in this range"
          description="Pick a wider date range, or log some applications to see what's working."
        />
      </>
    );
  }

  const funnel = funnelSteps(s.funnel).map((f) => ({ ...f, label: STATUS_LABELS[f.stage] }));
  const weekly = fillWeeks(s.weekly, range.from, range.to).map((w) => ({
    ...w,
    label: shortDate.format(new Date(`${w.week}T00:00:00Z`)),
  }));
  const byResume = withRates(s.by_resume);
  const breakdowns = [
    { value: "industry", label: "Industry", rows: withRates(s.by_industry) },
    {
      value: "source",
      label: "Job source",
      rows: withRates(relabel(s.by_source, JOB_SOURCE_LABELS as Record<JobSource, string>)),
    },
    {
      value: "mode",
      label: "Work mode",
      rows: withRates(relabel(s.by_work_mode, WORK_MODE_LABELS as Record<WorkMode, string>)),
    },
  ];
  const rounds = s.rounds.map((r) => ({
    ...r,
    label: ROUND_TYPE_LABELS[r.round_type],
    pass_rate: passRate(r),
  }));

  const tiles = [
    { label: "Applications in range", value: String(s.total), hint: `${s.applied} sent` },
    {
      label: "Avg. days to first response",
      value: s.timing.avg_days_to_response === null ? "—" : String(s.timing.avg_days_to_response),
      hint: `from ${s.timing.responses_measured} response${s.timing.responses_measured === 1 ? "" : "s"}`,
    },
    {
      label: "Avg. days to offer",
      value: s.timing.avg_days_to_offer === null ? "—" : String(s.timing.avg_days_to_offer),
      hint: `from ${s.timing.offers_measured} offer${s.timing.offers_measured === 1 ? "" : "s"}`,
    },
  ];

  return (
    <>
      {header}
      <ul className="mb-6 grid gap-3 sm:grid-cols-3">
        {tiles.map((t) => (
          <li key={t.label}>
            <Card className="gap-1 py-4">
              <CardContent className="px-4">
                <p className="text-xs text-muted-foreground">{t.label}</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums">{t.value}</p>
                <p className="text-xs text-muted-foreground">{t.hint}</p>
              </CardContent>
            </Card>
          </li>
        ))}
      </ul>

      <div className="grid gap-6 xl:grid-cols-2">
        <ChartCard
          title="Response and interview rate by resume version"
          description="Share of sent applications that got a response (moved past Applied) or reached interviews."
          className="xl:col-span-2"
          table={rateTable(byResume, "Resume version")}
        >
          {byResume.length ? (
            <RateBars data={byResume} />
          ) : (
            <p className="text-sm text-muted-foreground">No sent applications in this range.</p>
          )}
        </ChartCard>

        <ChartCard
          title="Funnel"
          description="Applications that ever reached each stage (or a later one), from status history."
          table={{
            head: ["Stage", "Applications", "% of total", "From previous"],
            rows: funnel.map((f) => [
              f.label,
              f.count,
              formatPercent(f.of_total),
              formatPercent(f.from_previous),
            ]),
          }}
        >
          <FunnelChart data={funnel} />
        </ChartCard>

        <ChartCard
          title="Applications per week"
          description="Sent applications by the week they were applied (weeks start Monday)."
          table={{
            head: ["Week of", "Applications"],
            rows: weekly.filter((w) => w.count).map((w) => [w.label, w.count]),
          }}
        >
          {weekly.length ? (
            <WeeklyLine data={weekly} />
          ) : (
            <p className="text-sm text-muted-foreground">No sent applications yet.</p>
          )}
        </ChartCard>

        <ChartCard
          title="Outcomes by segment"
          description="Response and interview rate by industry, job source and work mode."
        >
          <Tabs defaultValue="industry">
            <TabsList>
              {breakdowns.map((b) => (
                <TabsTrigger key={b.value} value={b.value}>
                  {b.label}
                </TabsTrigger>
              ))}
            </TabsList>
            {breakdowns.map((b) => (
              <TabsContent key={b.value} value={b.value} className="grid gap-3 pt-2">
                {b.rows.length ? (
                  <RateBars data={b.rows} />
                ) : (
                  <p className="text-sm text-muted-foreground">No data.</p>
                )}
                <details className="text-sm">
                  <summary className="cursor-pointer text-xs text-muted-foreground hover:underline">
                    Show as table
                  </summary>
                  <table className="mt-2 w-full text-left text-xs">
                    <thead className="text-muted-foreground">
                      <tr>
                        {rateTable(b.rows, b.label).head.map((h) => (
                          <th key={h} scope="col" className="py-1 pr-3 font-medium">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="tabular-nums">
                      {rateTable(b.rows, b.label).rows.map((r, i) => (
                        <tr key={i} className="border-t">
                          {r.map((c, j) => (
                            <td key={j} className="py-1 pr-3">
                              {c}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </details>
              </TabsContent>
            ))}
          </Tabs>
        </ChartCard>

        <ChartCard
          title="Interview pass rate by round type"
          description="Passed ÷ (passed + failed). Pending and cancelled rounds are left out."
          table={{
            head: ["Round type", "Rounds", "Passed", "Failed", "Pass rate"],
            rows: rounds.map((r) => [
              r.label,
              r.total,
              r.passed,
              r.failed,
              formatPercent(r.pass_rate),
            ]),
          }}
        >
          {rounds.length ? (
            <PassRateChart data={rounds} />
          ) : (
            <p className="text-sm text-muted-foreground">
              No interview rounds for applications in this range.
            </p>
          )}
        </ChartCard>
      </div>
    </>
  );
}
