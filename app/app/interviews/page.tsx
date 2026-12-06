import type { Metadata } from "next";
import { CalendarClock, CalendarDays, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SimpleFilterBar } from "@/components/filters/simple-filter-bar";
import { AddInterviewButton } from "@/components/interviews/add-interview-button";
import { InterviewRow } from "@/components/interviews/interview-row";
import { EmptyState } from "@/components/shared/empty-state";
import { ExportButton } from "@/components/shared/export-button";
import { PageHeader } from "@/components/shared/page-header";
import {
  INTERVIEW_MODES,
  INTERVIEW_MODE_LABELS,
  INTERVIEW_OUTCOMES,
  OUTCOME_LABELS,
  ROUND_TYPES,
  ROUND_TYPE_LABELS,
} from "@/lib/constants";
import { getLookups } from "@/lib/queries/lookups";
import { getInterviews, splitInterviews } from "@/lib/queries/interviews";
import { dateParam, isUuid, listParam } from "@/lib/search-params";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Interviews" };

export default async function InterviewsPage({ searchParams }: PageProps<"/app/interviews">) {
  const sp = await searchParams;
  const from = dateParam(sp.from);
  const to = dateParam(sp.to);
  const filters = {
    type: listParam(sp.type, ROUND_TYPES),
    outcome: listParam(sp.outcome, INTERVIEW_OUTCOMES),
    mode: listParam(sp.mode, INTERVIEW_MODES),
    company: listParam(sp.company).filter(isUuid),
    // Date filters are calendar days in UTC; good enough for a range filter.
    from: from ? `${from}T00:00:00Z` : null,
    to: to ? `${to}T23:59:59Z` : null,
  };
  const supabase = await createClient();
  const [rows, lookups, { data: apps }] = await Promise.all([
    getInterviews(supabase, filters),
    getLookups(supabase),
    supabase
      .from("applications")
      .select("id, role_title, company:companies!applications_company_fk ( name )")
      .not("status", "in", "(rejected,withdrawn,ghosted,accepted)")
      .order("last_activity_at", { ascending: false })
      .limit(500),
  ]);
  const { upcoming, past } = splitInterviews(rows);
  const appOptions = (apps ?? []).map((a) => ({
    id: a.id,
    label: `${a.company?.name ?? "?"} · ${a.role_title}`,
  }));
  const filtered = Object.values(filters).some((v) => (Array.isArray(v) ? v.length : v));

  const group = (title: string, list: typeof rows, empty: string) => (
    <Card>
      <CardHeader>
        <CardTitle>
          {title} <span className="font-normal text-muted-foreground">({list.length})</span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {list.length === 0 ? (
          <p className="text-sm text-muted-foreground">{empty}</p>
        ) : (
          <ul className="divide-y">
            {list.map((r) => (
              <InterviewRow key={r.id} round={r} />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );

  return (
    <>
      <PageHeader
        title="Interviews"
        description="Every round across your applications, in your local time."
        actions={
          <div className="flex gap-2">
            <Button asChild variant="outline" size="sm">
              <a href="/api/interviews/ics" download>
                <Download className="size-4" aria-hidden /> Export .ics
              </a>
            </Button>
            <ExportButton type="interviews" />
            <AddInterviewButton applications={appOptions} />
          </div>
        }
      />
      <SimpleFilterBar
        dateRange={{ label: "Scheduled" }}
        filters={[
          {
            kind: "multi",
            key: "type",
            label: "Round type",
            options: ROUND_TYPES.map((t) => ({ value: t, label: ROUND_TYPE_LABELS[t] })),
          },
          {
            kind: "multi",
            key: "outcome",
            label: "Outcome",
            options: INTERVIEW_OUTCOMES.map((o) => ({ value: o, label: OUTCOME_LABELS[o] })),
          },
          {
            kind: "multi",
            key: "mode",
            label: "Mode",
            options: INTERVIEW_MODES.map((m) => ({ value: m, label: INTERVIEW_MODE_LABELS[m] })),
          },
          {
            kind: "multi",
            key: "company",
            label: "Company",
            options: lookups.companies.map((c) => ({ value: c.id, label: c.name })),
          },
        ]}
      />
      {rows.length === 0 ? (
        <EmptyState
          icon={filtered ? CalendarDays : CalendarClock}
          title={filtered ? "No interviews match these filters" : "No interviews yet"}
          description={
            filtered
              ? "Try clearing some filters."
              : "Add interview rounds from an application, or right here, to keep prep notes and outcomes in one place."
          }
          action={
            filtered ? undefined : (
              <AddInterviewButton applications={appOptions} label="Add an interview" />
            )
          }
        />
      ) : (
        <div className="grid gap-6">
          {group("Upcoming", upcoming, "Nothing scheduled. Good time to prep or apply.")}
          {group("Past", past, "No past rounds yet.")}
        </div>
      )}
    </>
  );
}
