import "server-only";
import type { ServerSupabase } from "@/lib/supabase/server";

/** AI runs in the last 24 hours (rolling window), counted from saved results; RLS scopes it to the user. */
export async function aiRunsLast24h(supabase: ServerSupabase) {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { count, error } = await supabase
    .from("ai_match_results")
    .select("id", { count: "exact", head: true })
    .gte("created_at", since);
  if (error) throw error;
  return count ?? 0;
}
