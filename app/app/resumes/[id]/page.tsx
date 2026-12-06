import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Download, ExternalLink, FileText, ListChecks, Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ResumeActions } from "@/components/resumes/resume-actions";
import { EmptyState } from "@/components/shared/empty-state";
import { LocalTime } from "@/components/shared/local-time";
import { StatusBadge } from "@/components/shared/status-badge";
import { formatDateOnly, formatPercent } from "@/lib/format";
import { getResume, responseRate, signedResumeUrl } from "@/lib/queries/resumes";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Resume" };

export default async function ResumePage({ params }: PageProps<"/app/resumes/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const resume = await getResume(supabase, id);
  if (!resume) notFound();

  const [{ data: applications, error }, { data: statsRow }, previewUrl] = await Promise.all([
    supabase
      .from("applications")
      .select(
        "id, role_title, status, applied_on, last_activity_at, company:companies!applications_company_fk ( id, name )",
      )
      .eq("resume_version_id", id)
      .order("applied_on", { ascending: false, nullsFirst: false }),
    supabase.from("resume_version_stats").select("*").eq("resume_version_id", id).maybeSingle(),
    signedResumeUrl(supabase, resume.file_path, { expiresIn: 3600 }),
  ]);
  if (error) throw error;

  const stats = {
    applications: statsRow?.applications ?? 0,
    applied: statsRow?.applied ?? 0,
    responses: statsRow?.responses ?? 0,
    interviews: statsRow?.interviews ?? 0,
    offers: statsRow?.offers ?? 0,
  };
  const metrics: [string, string | number][] = [
    ["Applications", stats.applications],
    ["Response rate", formatPercent(responseRate(stats))],
    ["Interviews", stats.interviews],
    ["Offers", stats.offers],
  ];
  const rows = applications ?? [];

  return (
    <div className="grid gap-6">
      <Link
        href="/app/resumes"
        className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden /> Resumes
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight">{resume.name}</h1>
            {resume.is_default ? (
              <Badge variant="secondary" className="gap-1">
                <Star className="size-3" aria-hidden /> Default
              </Badge>
            ) : null}
            {resume.tags.map((t) => (
              <Badge key={t} variant="outline">
                {t}
              </Badge>
            ))}
          </div>
          {resume.description ? (
            <p className="mt-1 text-muted-foreground">{resume.description}</p>
          ) : null}
          <p className="mt-1 text-xs text-muted-foreground">
            Added <LocalTime iso={resume.created_at} variant="date" />
          </p>
        </div>
        <div className="flex items-center gap-2">
          {resume.file_path ? (
            <Button asChild variant="outline">
              <a href={`/api/resumes/${resume.id}/download`}>
                <Download className="size-4" aria-hidden /> Download PDF
              </a>
            </Button>
          ) : null}
          {resume.external_url ? (
            <Button asChild variant="outline">
              <a href={resume.external_url} target="_blank" rel="noreferrer">
                <ExternalLink className="size-4" aria-hidden /> Open link
              </a>
            </Button>
          ) : null}
          <ResumeActions
            resume={resume}
            usage={stats.applications}
            redirectOnDelete="/app/resumes"
          />
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {metrics.map(([k, v]) => (
          <Card key={k} className="py-4">
            <CardContent className="px-4">
              <dt className="text-xs text-muted-foreground">{k}</dt>
              <dd className="text-2xl font-semibold tabular-nums">{v}</dd>
            </CardContent>
          </Card>
        ))}
      </dl>

      <div className="grid gap-6 lg:grid-cols-[1fr_minmax(0,1.1fr)]">
        <Card>
          <CardHeader>
            <CardTitle>
              Used in {rows.length} application{rows.length === 1 ? "" : "s"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {rows.length === 0 ? (
              <EmptyState
                icon={ListChecks}
                title="Not attached to any application yet"
                description="Pick this version in an application's Resume field."
              />
            ) : (
              <ul className="divide-y">
                {rows.map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <Link
                        href={`/app/applications/${a.id}`}
                        className="block truncate font-medium hover:underline"
                      >
                        {a.role_title}
                      </Link>
                      <p className="truncate text-sm text-muted-foreground">
                        {a.company ? (
                          <Link href={`/app/companies/${a.company.id}`} className="hover:underline">
                            {a.company.name}
                          </Link>
                        ) : null}
                        {a.applied_on ? ` · applied ${formatDateOnly(a.applied_on)}` : null}
                      </p>
                    </div>
                    <StatusBadge status={a.status} />
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Preview</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4">
            {previewUrl ? (
              <iframe
                src={previewUrl}
                title={`PDF preview of ${resume.name}`}
                className="h-[70svh] w-full rounded-md border bg-muted"
              />
            ) : resume.file_path ? (
              <p className="text-sm text-destructive">
                The PDF couldn’t be loaded. Try downloading it instead.
              </p>
            ) : (
              <EmptyState
                icon={FileText}
                title="No PDF uploaded"
                description={
                  resume.external_url
                    ? "This version is stored as a link — use “Open link” above."
                    : undefined
                }
              />
            )}
            <details className="rounded-md border p-3">
              <summary className="cursor-pointer text-sm font-medium">
                Extracted text{" "}
                {resume.extracted_text
                  ? `(${resume.extracted_text.length.toLocaleString()} chars)`
                  : "(none)"}
              </summary>
              {resume.extracted_text ? (
                <pre className="mt-3 max-h-96 overflow-auto text-xs whitespace-pre-wrap text-muted-foreground">
                  {resume.extracted_text}
                </pre>
              ) : (
                <p className="mt-2 text-sm text-muted-foreground">
                  No text yet. Edit this version and paste the resume text so AI matching can use
                  it.
                </p>
              )}
            </details>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
