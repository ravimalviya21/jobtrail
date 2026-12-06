import "server-only";
import type { ServerSupabase } from "@/lib/supabase/server";
import type { InterviewMode, InterviewOutcome, RoundType } from "@/lib/constants";

export const INTERVIEW_SELECT = `
  id, application_id, round_number, round_type, scheduled_at, duration_mins, mode,
  meeting_link, interviewer_names, outcome, feedback, notes, created_at,
  application:applications!interview_rounds_application_fk (
    id, role_title, status,
    company:companies!applications_company_fk ( id, name )
  )
`;

export type InterviewFilters = {
  type?: RoundType[];
  outcome?: InterviewOutcome[];
  mode?: InterviewMode[];
  company?: string[];
  applicationId?: string;
  from?: string | null;
  to?: string | null;
};

export async function getInterviews(supabase: ServerSupabase, f: InterviewFilters = {}) {
  let q = supabase
    .from("interview_rounds")
    .select(INTERVIEW_SELECT)
    .order("scheduled_at", { ascending: true, nullsFirst: false })
    .order("round_number", { ascending: true })
    .limit(2000);
  if (f.applicationId) q = q.eq("application_id", f.applicationId);
  if (f.type?.length) q = q.in("round_type", f.type);
  if (f.outcome?.length) q = q.in("outcome", f.outcome);
  if (f.mode?.length) q = q.in("mode", f.mode);
  if (f.from) q = q.gte("scheduled_at", f.from);
  if (f.to) q = q.lte("scheduled_at", f.to);
  if (f.company?.length) {
    const { data: apps, error } = await supabase
      .from("applications")
      .select("id")
      .in("company_id", f.company)
      .limit(5000);
    if (error) throw error;
    const ids = (apps ?? []).map((a) => a.id);
    if (ids.length === 0) return [];
    q = q.in("application_id", ids);
  }
  const { data, error } = await q;
  if (error) throw error;
  return data ?? [];
}

export type InterviewItem = Awaited<ReturnType<typeof getInterviews>>[number];

/** Splits rounds into upcoming (soonest first) and past (most recent first). */
export function splitInterviews<T extends { scheduled_at: string | null; outcome: string }>(
  rows: T[],
  now = Date.now(),
) {
  const upcoming: T[] = [];
  const past: T[] = [];
  for (const r of rows) {
    const t = r.scheduled_at ? Date.parse(r.scheduled_at) : null;
    if (r.outcome === "pending" && (t === null || t >= now - 60 * 60_000)) upcoming.push(r);
    else past.push(r);
  }
  upcoming.sort((a, b) => (a.scheduled_at ?? "9999").localeCompare(b.scheduled_at ?? "9999"));
  past.sort((a, b) => (b.scheduled_at ?? "").localeCompare(a.scheduled_at ?? ""));
  return { upcoming, past };
}
