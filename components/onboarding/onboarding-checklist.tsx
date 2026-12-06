import Link from "next/link";
import { CheckCircle2, Circle } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LoadSampleDataButton } from "@/components/settings/sample-data-buttons";

/** First-run checklist on the dashboard; hidden once all three steps are done. */
export function OnboardingChecklist({
  resumes,
  companies,
  applications,
}: {
  resumes: number;
  companies: number;
  applications: number;
}) {
  const steps = [
    {
      done: resumes > 0,
      label: "Upload your first resume",
      href: "/app/resumes",
      hint: "PDF or a link",
    },
    {
      done: companies > 0,
      label: "Add a target company",
      href: "/app/companies",
      hint: "Where you'd like to work",
    },
    {
      done: applications > 0,
      label: "Log an application",
      href: "/app/applications",
      hint: "Track it through the pipeline",
    },
  ];
  const doneCount = steps.filter((s) => s.done).length;
  if (doneCount === steps.length) return null;

  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle>Get started</CardTitle>
        <CardDescription>
          {doneCount} of {steps.length} done. Or load sample data to look around first; you can
          clear it any time.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap items-end justify-between gap-4">
        <ol className="grid gap-2">
          {steps.map((s) => (
            <li key={s.label} className="flex items-center gap-2 text-sm">
              {s.done ? (
                <CheckCircle2 className="size-5 text-emerald-600" aria-label="Done" />
              ) : (
                <Circle className="size-5 text-muted-foreground" aria-label="Not done" />
              )}
              {s.done ? (
                <span className="text-muted-foreground line-through">{s.label}</span>
              ) : (
                <Link href={s.href} className="font-medium hover:underline">
                  {s.label}
                </Link>
              )}
              <span className="text-xs text-muted-foreground">· {s.hint}</span>
            </li>
          ))}
        </ol>
        {applications === 0 ? <LoadSampleDataButton /> : null}
      </CardContent>
    </Card>
  );
}
