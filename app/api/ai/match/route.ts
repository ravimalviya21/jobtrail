import { NextResponse } from "next/server";
import { z } from "zod";
import { MatchError, runMatch } from "@/lib/ai/match";
import { AI_DAILY_LIMIT, matchRequestSchema } from "@/lib/ai/schema";
import { aiRunsLast24h } from "@/lib/ai/usage";
import { isAiConfigured } from "@/lib/env.server";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 120;

const fail = (error: string, status: number, extra?: Record<string, unknown>) =>
  NextResponse.json({ ok: false, error, ...extra }, { status });

/**
 * POST /api/ai/match { application_id, resume_version_id }
 * Scores a resume version against an application's job description with Claude,
 * validates the structured result and saves it to ai_match_results.
 */
export async function POST(request: Request) {
  if (!isAiConfigured()) return fail("AI matching is not configured.", 503);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return fail("Unauthorized", 401);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail("Invalid JSON body.", 400);
  }
  const parsed = matchRequestSchema.safeParse(body);
  if (!parsed.success)
    return fail("Invalid request.", 400, { fieldErrors: z.flattenError(parsed.error).fieldErrors });
  const { application_id, resume_version_id } = parsed.data;

  // Ownership: RLS returns nothing for rows the caller doesn't own.
  const [{ data: app, error: appError }, { data: resume, error: resumeError }] = await Promise.all([
    supabase
      .from("applications")
      .select("id, role_title, job_description, company:companies!applications_company_fk ( name )")
      .eq("id", application_id)
      .maybeSingle(),
    supabase
      .from("resume_versions")
      .select("id, name, extracted_text")
      .eq("id", resume_version_id)
      .maybeSingle(),
  ]);
  if (appError || resumeError) return fail("Could not load the records.", 500);
  if (!app || !resume) return fail("Application or resume version not found.", 404);
  if (!app.job_description?.trim() || app.job_description.trim().length < 50) {
    return fail(
      "Add the job description to this application first (at least a few sentences).",
      422,
    );
  }
  if (!resume.extracted_text?.trim() || resume.extracted_text.trim().length < 50) {
    return fail(
      `“${resume.name}” has no resume text. Upload a PDF or paste the text on the resume page.`,
      422,
    );
  }

  const used = await aiRunsLast24h(supabase);
  if (used >= AI_DAILY_LIMIT) {
    return fail(
      `You've used all ${AI_DAILY_LIMIT} AI matches for the last 24 hours. Try again later.`,
      429,
      { used },
    );
  }

  try {
    const { result, model } = await runMatch({
      role: app.role_title,
      company: app.company?.name ?? "",
      jobDescription: app.job_description,
      resumeText: resume.extracted_text,
    });
    const { data: row, error } = await supabase
      .from("ai_match_results")
      .insert({ ...result, application_id, resume_version_id, model, user_id: user.id })
      .select("*")
      .single();
    if (error) {
      console.error("[ai] save", error);
      return fail("The analysis finished but couldn't be saved.", 500);
    }
    return NextResponse.json({
      ok: true,
      data: { ...row, resume_name: resume.name },
      used: used + 1,
    });
  } catch (error) {
    if (error instanceof MatchError) return fail(error.message, error.status);
    console.error("[ai] unexpected", error);
    return fail("Something went wrong. Please try again.", 500);
  }
}
