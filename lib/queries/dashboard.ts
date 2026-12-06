import "server-only";
import { addDaysISO, todayISO } from "@/lib/format";
import { INTERVIEW_SELECT } from "@/lib/queries/interviews";
import type { ServerSupabase } from "@/lib/supabase/server";
import { zonedMidnight } from "@/lib/timezone";

export type FollowupItem = {
  id: string;
  role_title: string;
  status: import("@/lib/constants").ApplicationStatus;
  company_id: string;
  company_name: string;
  last_activity_at: string;
  next_followup_on: string | null;
  reason: "scheduled" | "stale";
  days_idle: number;
};

export async function getFollowups(supabase: ServerSupabase, timeZone: string) {
  const { data, error } = await supabase.rpc("needs_followup", { p_today: todayISO(timeZone) });
  if (error) throw error;
  return (data ?? []) as FollowupItem[];
}

export type DashboardStats = {
  total: number;
  active: number;
  interviews_this_week: number;
  offers: number;
  applied: number;
  responded: number;
};

/** Monday-to-Monday bounds of the current week in the user's timezone. */
export function weekBounds(timeZone: string, now = new Date()) {
  const today = now.toLocaleDateString("en-CA", { timeZone });
  const dow = new Date(`${today}T00:00:00Z`).getUTCDay(); // 0 = Sunday
  const monday = addDaysISO(today, -((dow + 6) % 7));
  return {
    start: zonedMidnight(monday, timeZone),
    end: zonedMidnight(addDaysISO(monday, 7), timeZone),
  };
}

export async function getDashboard(supabase: ServerSupabase, timeZone: string) {
  const week = weekBounds(timeZone);
  const now = new Date();
  const [stats, upcoming, activity] = await Promise.all([
    supabase.rpc("dashboard_stats", {
      p_week_start: week.start.toISOString(),
      p_week_end: week.end.toISOString(),
    }),
    supabase
      .from("interview_rounds")
      .select(INTERVIEW_SELECT)
      .eq("outcome", "pending")
      .gte("scheduled_at", new Date(now.getTime() - 60 * 60_000).toISOString())
      .lte("scheduled_at", new Date(now.getTime() + 14 * 86_400_000).toISOString())
      .order("scheduled_at")
      .limit(20),
    supabase
      .from("application_status_history")
      .select(
        `id, from_status, to_status, changed_at,
         application:applications!status_history_application_fk (
           id, role_title, company:companies!applications_company_fk ( id, name )
         )`,
      )
      .order("changed_at", { ascending: false })
      .limit(15),
  ]);
  if (stats.error) throw stats.error;
  if (upcoming.error) throw upcoming.error;
  if (activity.error) throw activity.error;
  return {
    stats: stats.data as unknown as DashboardStats,
    upcoming: upcoming.data ?? [],
    activity: activity.data ?? [],
  };
}
