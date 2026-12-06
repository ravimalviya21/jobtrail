import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ApplicationActions } from "@/components/applications/application-actions";
import { LocalTime } from "@/components/shared/local-time";
import { StatusBadge } from "@/components/shared/status-badge";
import { JOB_SOURCE_LABELS, WORK_MODE_LABELS } from "@/lib/constants";
import { formatDateOnly, formatSalary } from "@/lib/format";
import { getApplication } from "@/lib/queries/applications";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Application" };

export default async function ApplicationPage({ params }: PageProps<"/app/applications/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const app = await getApplication(supabase, id);
  if (!app) notFound();
  const { company, resume, ...application } = app;

  const details: [string, React.ReactNode][] = [
    ["Status", <StatusBadge key="s" status={app.status} />],
    ["Applied on", formatDateOnly(app.applied_on)],
    ["Source", app.job_source ? JOB_SOURCE_LABELS[app.job_source] : "—"],
    ["Location", app.location ?? "—"],
    ["Work mode", app.work_mode ? WORK_MODE_LABELS[app.work_mode] : "—"],
    ["Salary", formatSalary(app.salary_min, app.salary_max, app.currency)],
    [
      "Resume",
      resume ? (
        <Link key="r" href={`/app/resumes/${resume.id}`} className="hover:underline">
          {resume.name}
        </Link>
      ) : (
        "—"
      ),
    ],
    ["Last activity", <LocalTime key="la" iso={app.last_activity_at} variant="relative" />],
    ["Next follow-up", formatDateOnly(app.next_followup_on)],
  ];

  return (
    <div className="grid gap-6">
      <Link
        href="/app/applications"
        className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden /> Applications
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">{app.role_title}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
            {company ? (
              <Link
                href={`/app/companies/${company.id}`}
                className="font-medium text-foreground hover:underline"
              >
                {company.name}
              </Link>
            ) : null}
            {app.job_url ? (
              <a
                href={app.job_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 hover:underline"
              >
                Job posting <ExternalLink className="size-3" aria-hidden />
              </a>
            ) : null}
          </div>
        </div>
        <ApplicationActions application={application} />
      </div>

      <Tabs defaultValue="overview">
        <TabsList className="flex-wrap">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="jd">Job description</TabsTrigger>
        </TabsList>
        <TabsContent value="overview" className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Details</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid grid-cols-[8rem_1fr] gap-y-2 text-sm">
                {details.map(([k, v]) => (
                  <div key={k} className="contents">
                    <dt className="text-muted-foreground">{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Notes</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm whitespace-pre-wrap">{app.notes || "No notes yet."}</p>
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="jd">
          <Card>
            <CardContent className="pt-6">
              {app.job_description ? (
                <p className="text-sm leading-relaxed whitespace-pre-wrap">{app.job_description}</p>
              ) : (
                <p className="text-sm text-muted-foreground">
                  No job description saved. Edit the application to paste one.
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
