"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatPercent } from "@/lib/format";

/* Shared, recessive chart chrome. Colors come from CSS variables so light/dark swap. */
const AXIS = {
  stroke: "var(--muted-foreground)",
  fontSize: 12,
  tickLine: false,
  axisLine: false,
} as const;
const GRID = { stroke: "var(--border)", strokeDasharray: "0", vertical: false } as const;
const CURSOR = { fill: "var(--muted)", opacity: 0.5 };

function TooltipBox({
  title,
  rows,
}: {
  title: string;
  rows: { label: string; value: string; color?: string }[];
}) {
  return (
    <div className="rounded-md border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md">
      <p className="mb-1 font-medium">{title}</p>
      {rows.map((r) => (
        <p key={r.label} className="flex items-center gap-2">
          {r.color ? (
            <span
              className="size-2 rounded-full"
              style={{ backgroundColor: r.color }}
              aria-hidden
            />
          ) : null}
          <span className="text-muted-foreground">{r.label}</span>
          <span className="ml-auto font-medium tabular-nums">{r.value}</span>
        </p>
      ))}
    </div>
  );
}

/** Single-series horizontal bars (funnel, pass rates). */
export function HorizontalBars({
  data,
  valueKey,
  labelKey,
  displayKey,
  max,
  tooltip,
  height,
}: {
  data: Record<string, unknown>[];
  valueKey: string;
  labelKey: string;
  /** Field holding the text label shown at the end of each bar. */
  displayKey: string;
  max?: number;
  tooltip: (row: Record<string, unknown>) => {
    title: string;
    rows: { label: string; value: string }[];
  };
  height?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={height ?? Math.max(160, data.length * 40 + 20)}>
      <BarChart
        data={data}
        layout="vertical"
        margin={{ top: 4, right: 96, bottom: 4, left: 8 }}
        barCategoryGap={8}
      >
        <XAxis type="number" hide domain={[0, max ?? "auto"]} />
        <YAxis type="category" dataKey={labelKey} width={130} {...AXIS} />
        <Tooltip
          cursor={CURSOR}
          content={({ active, payload }) =>
            active && payload?.[0] ? (
              <TooltipBox {...tooltip(payload[0].payload as Record<string, unknown>)} />
            ) : null
          }
        />
        <Bar
          dataKey={valueKey}
          fill="var(--series-1)"
          radius={[0, 4, 4, 0]}
          maxBarSize={24}
          minPointSize={2}
          isAnimationActive={false}
        >
          <LabelList
            dataKey={displayKey}
            position="right"
            className="fill-foreground text-xs tabular-nums"
          />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Applications per week (single line, crosshair tooltip). */
export function WeeklyLine({ data }: { data: { week: string; count: number; label: string }[] }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <LineChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: -16 }}>
        <CartesianGrid {...GRID} />
        <XAxis dataKey="label" {...AXIS} interval="preserveStartEnd" minTickGap={24} />
        <YAxis allowDecimals={false} {...AXIS} />
        <Tooltip
          cursor={{ stroke: "var(--muted-foreground)", strokeWidth: 1 }}
          content={({ active, payload }) =>
            active && payload?.[0] ? (
              <TooltipBox
                title={`Week of ${(payload[0].payload as { label: string }).label}`}
                rows={[
                  {
                    label: "Applications",
                    value: String(payload[0].value),
                    color: "var(--series-1)",
                  },
                ]}
              />
            ) : null
          }
        />
        <Line
          type="linear"
          dataKey="count"
          stroke="var(--series-1)"
          strokeWidth={2}
          dot={
            data.length <= 16
              ? { r: 4, strokeWidth: 2, stroke: "var(--card)", fill: "var(--series-1)" }
              : false
          }
          activeDot={{ r: 5, strokeWidth: 2, stroke: "var(--card)" }}
          isAnimationActive={false}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

export type RateRow = {
  label: string;
  applied: number;
  responded: number;
  interviewed: number;
  offered: number;
  response_rate: number | null;
  interview_rate: number | null;
};

const RATE_SERIES = [
  { key: "response_rate", label: "Response rate", color: "var(--series-1)", count: "responded" },
  {
    key: "interview_rate",
    label: "Interview rate",
    color: "var(--series-2)",
    count: "interviewed",
  },
] as const;

/** Response and interview rate per group (two series on one 0–100% axis). */
export function RateBars({ data }: { data: RateRow[] }) {
  const rows = data.map((d) => ({
    ...d,
    response_rate: d.response_rate ?? 0,
    interview_rate: d.interview_rate ?? 0,
  }));
  return (
    <div className="grid gap-2">
      <ul className="flex flex-wrap gap-4 text-xs text-muted-foreground" aria-label="Legend">
        {RATE_SERIES.map((s) => (
          <li key={s.key} className="flex items-center gap-1.5">
            <span
              className="size-2.5 rounded-sm"
              style={{ backgroundColor: s.color }}
              aria-hidden
            />{" "}
            {s.label}
          </li>
        ))}
      </ul>
      <ResponsiveContainer width="100%" height={260}>
        <BarChart
          data={rows}
          margin={{ top: 16, right: 8, bottom: 0, left: -16 }}
          barGap={2}
          barCategoryGap="24%"
        >
          <CartesianGrid {...GRID} />
          <XAxis
            dataKey="label"
            {...AXIS}
            interval={0}
            tickFormatter={(v: string) => (v.length > 18 ? `${v.slice(0, 17)}…` : v)}
          />
          <YAxis domain={[0, 1]} tickFormatter={(v: number) => formatPercent(v)} {...AXIS} />
          <Tooltip
            cursor={CURSOR}
            content={({ active, payload }) => {
              if (!active || !payload?.[0]) return null;
              const d = payload[0].payload as RateRow;
              return (
                <TooltipBox
                  title={d.label}
                  rows={[
                    { label: "Applied", value: String(d.applied) },
                    ...RATE_SERIES.map((s) => ({
                      label: s.label,
                      value: `${formatPercent(d[s.key])} (${d[s.count]})`,
                      color: s.color,
                    })),
                    { label: "Offers", value: String(d.offered) },
                  ]}
                />
              );
            }}
          />
          {RATE_SERIES.map((s) => (
            <Bar
              key={s.key}
              dataKey={s.key}
              name={s.label}
              fill={s.color}
              radius={[4, 4, 0, 0]}
              maxBarSize={36}
              minPointSize={2}
              isAnimationActive={false}
            >
              {rows.length <= 4 ? (
                <LabelList
                  dataKey={s.key}
                  position="top"
                  className="fill-foreground text-[11px] tabular-nums"
                  formatter={(v: unknown) => (typeof v === "number" ? formatPercent(v) : "")}
                />
              ) : null}
            </Bar>
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export type FunnelRow = {
  label: string;
  count: number;
  of_total: number | null;
  from_previous: number | null;
};

export function FunnelChart({ data }: { data: FunnelRow[] }) {
  return (
    <HorizontalBars
      data={data.map((f) => ({ ...f, display: `${f.count} · ${formatPercent(f.of_total)}` }))}
      valueKey="count"
      labelKey="label"
      displayKey="display"
      tooltip={(row) => {
        const f = row as FunnelRow;
        return {
          title: f.label,
          rows: [
            { label: "Applications", value: String(f.count) },
            { label: "Of total", value: formatPercent(f.of_total) },
            { label: "From previous stage", value: formatPercent(f.from_previous) },
          ],
        };
      }}
    />
  );
}

export type PassRateRow = {
  label: string;
  total: number;
  passed: number;
  failed: number;
  pass_rate: number | null;
};

export function PassRateChart({ data }: { data: PassRateRow[] }) {
  const rows = data.map((r) => ({
    ...r,
    pass_value: r.pass_rate ?? 0,
    display: r.pass_rate === null ? "no result yet" : formatPercent(r.pass_rate),
  }));
  return (
    <HorizontalBars
      data={rows}
      valueKey="pass_value"
      labelKey="label"
      max={1}
      displayKey="display"
      tooltip={(row) => {
        const r = row as PassRateRow;
        return {
          title: r.label,
          rows: [
            { label: "Pass rate", value: formatPercent(r.pass_rate) },
            { label: "Passed / failed", value: `${r.passed} / ${r.failed}` },
            { label: "All rounds", value: String(r.total) },
          ],
        };
      }}
    />
  );
}
