import type { Metadata } from "next";
import Link from "next/link";
import { FileText, Link2, Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { AddResumeButton } from "@/components/resumes/add-resume-button";
import { ResumeActions } from "@/components/resumes/resume-actions";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { formatPercent } from "@/lib/format";
import { getResumes, responseRate } from "@/lib/queries/resumes";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Resumes" };

export default async function ResumesPage() {
  const supabase = await createClient();
  const resumes = await getResumes(supabase);

  return (
    <>
      <PageHeader
        title="Resumes"
        description="Every version you send out, and how each one is performing."
        actions={<AddResumeButton />}
      />
      {resumes.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No resume versions yet"
          description="Upload a PDF or paste a link. Attach versions to applications to compare response rates."
          action={<AddResumeButton label="Add your first resume" />}
        />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {resumes.map((r) => {
            const rate = responseRate(r.stats);
            const metrics: [string, string | number][] = [
              ["Used in", r.stats.applications],
              ["Response rate", formatPercent(rate)],
              ["Interviews", r.stats.interviews],
              ["Offers", r.stats.offers],
            ];
            return (
              <li key={r.id}>
                <Card className="h-full">
                  <CardHeader className="flex flex-row items-start justify-between gap-2">
                    <div className="min-w-0">
                      <CardTitle className="flex items-center gap-2">
                        <Link href={`/app/resumes/${r.id}`} className="truncate hover:underline">
                          {r.name}
                        </Link>
                        {r.is_default ? (
                          <Badge variant="secondary" className="gap-1">
                            <Star className="size-3" aria-hidden /> Default
                          </Badge>
                        ) : null}
                      </CardTitle>
                      {r.description ? (
                        <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                          {r.description}
                        </p>
                      ) : null}
                    </div>
                    <ResumeActions resume={r} usage={r.stats.applications} />
                  </CardHeader>
                  <CardContent className="grid gap-3">
                    <dl className="grid grid-cols-4 gap-2 text-center">
                      {metrics.map(([k, v]) => (
                        <div key={k} className="rounded-md bg-muted/60 p-2">
                          <dd className="text-lg font-semibold tabular-nums">{v}</dd>
                          <dt className="text-[11px] leading-tight text-muted-foreground">{k}</dt>
                        </div>
                      ))}
                    </dl>
                    {r.tags.length ? (
                      <div className="flex flex-wrap gap-1">
                        {r.tags.map((t) => (
                          <Badge key={t} variant="outline">
                            {t}
                          </Badge>
                        ))}
                      </div>
                    ) : null}
                  </CardContent>
                  <CardFooter className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                    {r.file_path ? (
                      <span className="inline-flex items-center gap-1">
                        <FileText className="size-3.5" aria-hidden /> PDF
                      </span>
                    ) : null}
                    {r.external_url ? (
                      <a
                        href={r.external_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 hover:underline"
                      >
                        <Link2 className="size-3.5" aria-hidden /> Link
                      </a>
                    ) : null}
                    {!r.has_text ? (
                      <span className="text-amber-600 dark:text-amber-400">
                        No text for AI matching
                      </span>
                    ) : null}
                    <Link href={`/app/resumes/${r.id}`} className="ml-auto hover:underline">
                      View applications →
                    </Link>
                  </CardFooter>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
