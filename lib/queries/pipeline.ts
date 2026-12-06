import "server-only";
import type { ServerSupabase } from "@/lib/supabase/server";
import type { Filters } from "@/lib/filters";
import { getApplications, type ApplicationListItem } from "@/lib/queries/applications";

export type PipelineCard = ApplicationListItem & { next_interview_at: string | null };

/** Applications for the board, each with its next upcoming (pending) interview. */
export async function getPipeline(
  supabase: ServerSupabase,
  filters: Filters,
): Promise<PipelineCard[]> {
  const [applications, { data: rounds, error }] = await Promise.all([
    getApplications(supabase, filters),
    supabase
      .from("interview_rounds")
      .select("application_id, scheduled_at")
      .eq("outcome", "pending")
      .gte("scheduled_at", new Date().toISOString())
      .order("scheduled_at", { ascending: true }),
  ]);
  if (error) throw error;
  const next = new Map<string, string>();
  for (const r of rounds ?? []) {
    if (r.scheduled_at && !next.has(r.application_id)) next.set(r.application_id, r.scheduled_at);
  }
  return applications
    .map((a) => ({ ...a, next_interview_at: next.get(a.id) ?? null }))
    .sort((a, b) => a.position - b.position || b.updated_at.localeCompare(a.updated_at));
}
