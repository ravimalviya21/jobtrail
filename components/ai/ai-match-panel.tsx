"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, CircleSlash, Loader2, Sparkles, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { SelectField } from "@/components/form/select-field";
import { EmptyState } from "@/components/shared/empty-state";
import { LocalTime } from "@/components/shared/local-time";
import { ScoreGauge } from "@/components/ai/score-gauge";
import { cn } from "@/lib/utils";

export type MatchRow = {
  id: string;
  resume_version_id: string | null;
  resume_name: string | null;
  score: number;
  summary: string;
  matched_skills: string[];
  missing_skills: string[];
  suggestions: string[];
  model: string;
  created_at: string;
};

export function AiMatchPanel({
  configured,
  applicationId,
  hasJobDescription,
  resumes,
  defaultResumeId,
  history,
  used,
  limit,
}: {
  configured: boolean;
  applicationId: string;
  hasJobDescription: boolean;
  resumes: { id: string; name: string; has_text: boolean }[];
  defaultResumeId: string | null;
  history: MatchRow[];
  used: number;
  limit: number;
}) {
  const router = useRouter();
  const [resumeId, setResumeId] = useState(
    defaultResumeId ?? resumes.find((r) => r.has_text)?.id ?? "",
  );
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string>();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [usedNow, setUsedNow] = useState(used);
  const selected = history.find((h) => h.id === selectedId) ?? history[0];
  const chosen = resumes.find((r) => r.id === resumeId);
  const remaining = Math.max(0, limit - usedNow);

  if (!configured) {
    return (
      <EmptyState
        icon={CircleSlash}
        title="AI matching is not configured"
        description="Set ANTHROPIC_API_KEY on the server to score resumes against job descriptions. Everything else works without it."
      />
    );
  }

  const analyze = async () => {
    setRunning(true);
    setError(undefined);
    try {
      const res = await fetch("/api/ai/match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ application_id: applicationId, resume_version_id: resumeId }),
      });
      const json = (await res.json().catch(() => null)) as
        | { ok: true; data: MatchRow; used: number }
        | { ok: false; error: string; used?: number }
        | null;
      if (!json || !json.ok) {
        const message = json?.error ?? `Request failed (${res.status})`;
        setError(message);
        if (json && "used" in json && typeof json.used === "number") setUsedNow(json.used);
        toast.error(message);
        return;
      }
      setUsedNow(json.used);
      setSelectedId(json.data.id);
      toast.success(`Match score: ${json.data.score}`);
      router.refresh();
    } catch {
      setError("Network error. Check your connection and try again.");
    } finally {
      setRunning(false);
    }
  };

  const blocker = !hasJobDescription
    ? "Add the job description to this application first (Edit → Job description)."
    : resumes.length === 0
      ? "Add a resume version first."
      : chosen && !chosen.has_text
        ? `“${chosen.name}” has no text to analyse. Upload a PDF or paste the text on the resume page.`
        : null;

  return (
    <div className="grid gap-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="size-4" aria-hidden /> Resume ↔ job description match
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-end gap-3">
          <div className="grid w-full gap-1.5 sm:w-72">
            <Label htmlFor="ai-resume">Resume version</Label>
            <SelectField
              id="ai-resume"
              value={resumeId}
              onChange={setResumeId}
              placeholder="Choose a resume…"
              options={resumes.map((r) => ({
                value: r.id,
                label: r.has_text ? r.name : `${r.name} (no text)`,
              }))}
            />
          </div>
          <Button
            onClick={analyze}
            disabled={running || !resumeId || Boolean(blocker) || remaining === 0}
          >
            {running ? (
              <Loader2 className="size-4 animate-spin" aria-hidden />
            ) : (
              <Sparkles className="size-4" aria-hidden />
            )}
            {running ? "Analyzing… (up to a minute)" : "Analyze"}
          </Button>
          <p className="text-xs text-muted-foreground" aria-live="polite">
            {remaining} of {limit} runs left in the last 24 hours
          </p>
          {blocker ? <p className="w-full text-sm text-muted-foreground">{blocker}</p> : null}
          {error ? (
            <Alert variant="destructive" className="w-full">
              <AlertCircle className="size-4" aria-hidden />
              <AlertTitle>Analysis failed</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}
        </CardContent>
      </Card>

      {selected ? (
        <Card aria-live="polite">
          <CardContent className="grid gap-6 pt-6">
            <div className="flex flex-wrap items-start gap-6">
              <ScoreGauge score={selected.score} />
              <div className="min-w-0 flex-1">
                <p className="text-xs text-muted-foreground">
                  {selected.resume_name ?? "Deleted resume"} ·{" "}
                  <LocalTime iso={selected.created_at} /> · {selected.model}
                </p>
                <p className="mt-2 text-sm leading-relaxed">{selected.summary}</p>
              </div>
            </div>
            <div className="grid gap-6 md:grid-cols-2">
              <SkillList
                title="Matched"
                icon={CheckCircle2}
                items={selected.matched_skills}
                tone="good"
              />
              <SkillList
                title="Missing"
                icon={XCircle}
                items={selected.missing_skills}
                tone="bad"
              />
            </div>
            <div>
              <h3 className="mb-2 text-sm font-medium">Suggestions</h3>
              <ol className="list-decimal space-y-1.5 pl-5 text-sm">
                {selected.suggestions.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ol>
            </div>
          </CardContent>
        </Card>
      ) : (
        <p className="text-sm text-muted-foreground">No analyses yet for this application.</p>
      )}

      {history.length > 1 ? (
        <Card>
          <CardHeader>
            <CardTitle>History</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="divide-y">
              {history.map((h) => (
                <li key={h.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(h.id)}
                    aria-pressed={h.id === selected?.id}
                    className={cn(
                      "flex w-full items-center gap-3 rounded px-2 py-2 text-left text-sm hover:bg-muted/60",
                      h.id === selected?.id && "bg-muted",
                    )}
                  >
                    <span className="w-10 font-semibold tabular-nums">{h.score}</span>
                    <span className="min-w-0 flex-1 truncate">
                      {h.resume_name ?? "Deleted resume"}
                    </span>
                    <LocalTime
                      iso={h.created_at}
                      variant="relative"
                      className="text-xs text-muted-foreground"
                    />
                  </button>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

function SkillList({
  title,
  icon: Icon,
  items,
  tone,
}: {
  title: string;
  icon: typeof CheckCircle2;
  items: string[];
  tone: "good" | "bad";
}) {
  return (
    <div>
      <h3 className="mb-2 flex items-center gap-1.5 text-sm font-medium">
        <Icon
          className={cn("size-4", tone === "good" ? "text-emerald-600" : "text-rose-600")}
          aria-hidden
        />{" "}
        {title} ({items.length})
      </h3>
      {items.length ? (
        <ul className="flex flex-wrap gap-1.5">
          {items.map((s) => (
            <li key={s}>
              <Badge variant="outline">{s}</Badge>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">None.</p>
      )}
    </div>
  );
}
