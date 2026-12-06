import "server-only";
import type { ServerSupabase } from "@/lib/supabase/server";
import type { Filters } from "@/lib/filters";
import { hasApplicationLevelFilters, hasCompanyLevelFilters } from "@/lib/filters";
import { escapeLike, pgArray, pgList, sanitizeOrTerm } from "@/lib/queries/postgrest";

/** Company ids matching company-level filters (domain, size, priority, tags), or null if none set. */
export async function companyIdsForCompanyFilters(
  supabase: ServerSupabase,
  f: Filters,
): Promise<string[] | null> {
  if (!hasCompanyLevelFilters(f)) return null;
  let q = supabase.from("companies").select("id");
  if (f.domain.length) q = q.in("domain_industry", f.domain);
  if (f.size.length) q = q.in("size", f.size);
  if (f.priority.length) q = q.in("priority", f.priority);
  if (f.tag.length) q = q.overlaps("tags", pgArray(f.tag));
  const { data, error } = await q;
  if (error) throw error;
  return data.map((r) => r.id);
}

/** Company ids whose name contains the search term. */
export async function companyIdsForName(supabase: ServerSupabase, term: string): Promise<string[]> {
  const { data, error } = await supabase
    .from("companies")
    .select("id")
    .ilike("name", `%${escapeLike(term)}%`)
    .limit(500);
  if (error) throw error;
  return data.map((r) => r.id);
}

/** Company ids that list one of the locations (or have it as HQ). */
export async function companyIdsForLocations(
  supabase: ServerSupabase,
  locations: string[],
): Promise<string[]> {
  const { data, error } = await supabase
    .from("companies")
    .select("id")
    .or(`locations.ov.${pgArray(locations)},hq_location.in.${pgList(locations)}`);
  if (error) throw error;
  return data.map((r) => r.id);
}

/** Company ids having at least one application matching the application-level filters. */
export async function companyIdsForApplicationFilters(
  supabase: ServerSupabase,
  f: Filters,
): Promise<string[] | null> {
  if (!hasApplicationLevelFilters(f)) return null;
  let q = supabase.from("applications").select("company_id");
  if (f.status.length) q = q.in("status", f.status);
  if (f.mode.length) q = q.in("work_mode", f.mode);
  if (f.resume.length) q = q.or(resumeOrFilter(f.resume));
  if (f.from) q = q.gte("applied_on", f.from);
  if (f.to) q = q.lte("applied_on", f.to);
  const { data, error } = await q;
  if (error) throw error;
  return Array.from(new Set(data.map((r) => r.company_id)));
}

export function resumeOrFilter(resume: string[]) {
  const ids = resume.filter((r) => r !== "none");
  const parts: string[] = [];
  if (resume.includes("none")) parts.push("resume_version_id.is.null");
  if (ids.length) parts.push(`resume_version_id.in.(${ids.join(",")})`);
  return parts.join(",");
}

export { sanitizeOrTerm };
