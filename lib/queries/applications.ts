import "server-only";
import type { ServerSupabase } from "@/lib/supabase/server";
import type { Filters } from "@/lib/filters";
import {
  companyIdsForCompanyFilters,
  companyIdsForLocations,
  companyIdsForName,
  resumeOrFilter,
} from "@/lib/queries/filter-ids";
import { pgList, sanitizeOrTerm } from "@/lib/queries/postgrest";

export const APPLICATION_LIST_SELECT = `
  id, role_title, status, location, work_mode, job_source, job_url, applied_on,
  last_activity_at, next_followup_on, salary_min, salary_max, currency, position,
  company_id, resume_version_id, created_at, updated_at, is_sample,
  company:companies!applications_company_fk ( id, name, domain_industry, priority ),
  resume:resume_versions!applications_resume_fk ( id, name )
`;

export const MAX_LIST_ROWS = 2000;

/**
 * Applications matching the filters. Company-level filters are resolved to
 * company ids first (PostgREST can't OR across embedded tables).
 */
export async function getApplications(supabase: ServerSupabase, f: Filters) {
  let query = supabase
    .from("applications")
    .select(APPLICATION_LIST_SELECT)
    .order("updated_at", { ascending: false })
    .limit(MAX_LIST_ROWS);

  const companyIds = await companyIdsForCompanyFilters(supabase, f);
  if (companyIds) {
    if (companyIds.length === 0) return [];
    query = query.in("company_id", companyIds);
  }

  const term = sanitizeOrTerm(f.q);
  if (term) {
    const ids = await companyIdsForName(supabase, term);
    const parts = [`role_title.ilike.*${term}*`];
    if (ids.length) parts.push(`company_id.in.(${ids.join(",")})`);
    query = query.or(parts.join(","));
  }

  if (f.location.length) {
    const ids = await companyIdsForLocations(supabase, f.location);
    const parts = [`location.in.${pgList(f.location)}`];
    if (ids.length) parts.push(`company_id.in.(${ids.join(",")})`);
    query = query.or(parts.join(","));
  }

  if (f.status.length) query = query.in("status", f.status);
  if (f.mode.length) query = query.in("work_mode", f.mode);
  if (f.resume.length) query = query.or(resumeOrFilter(f.resume));
  if (f.from) query = query.gte("applied_on", f.from);
  if (f.to) query = query.lte("applied_on", f.to);

  const { data, error } = await query;
  if (error) throw error;
  return data;
}

export type ApplicationListItem = Awaited<ReturnType<typeof getApplications>>[number];

export async function getApplication(supabase: ServerSupabase, id: string) {
  const { data, error } = await supabase
    .from("applications")
    .select(
      `*, company:companies!applications_company_fk ( id, name, domain_industry, website, locations ),
       resume:resume_versions!applications_resume_fk ( id, name, file_path, external_url, extracted_text )`,
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export type ApplicationDetail = NonNullable<Awaited<ReturnType<typeof getApplication>>>;
