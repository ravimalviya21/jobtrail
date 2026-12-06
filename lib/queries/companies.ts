import "server-only";
import type { ServerSupabase } from "@/lib/supabase/server";
import type { Filters } from "@/lib/filters";
import { STATUS_RANK, type ApplicationStatus } from "@/lib/constants";
import { companyIdsForApplicationFilters } from "@/lib/queries/filter-ids";
import { escapeLike, pgArray, pgList } from "@/lib/queries/postgrest";

export function mostAdvancedStatus(statuses: ApplicationStatus[]): ApplicationStatus | null {
  return statuses.reduce<ApplicationStatus | null>(
    (best, s) => (best === null || STATUS_RANK[s] > STATUS_RANK[best] ? s : best),
    null,
  );
}

export async function getCompanies(supabase: ServerSupabase, f: Filters) {
  let query = supabase
    .from("companies")
    .select("*, applications:applications!applications_company_fk ( id, status )")
    .order("name")
    .limit(2000);

  if (f.q) query = query.ilike("name", `%${escapeLike(f.q)}%`);
  if (f.domain.length) query = query.in("domain_industry", f.domain);
  if (f.size.length) query = query.in("size", f.size);
  if (f.priority.length) query = query.in("priority", f.priority);
  if (f.tag.length) query = query.overlaps("tags", pgArray(f.tag));
  if (f.location.length) {
    query = query.or(`locations.ov.${pgArray(f.location)},hq_location.in.${pgList(f.location)}`);
  }

  const appCompanyIds = await companyIdsForApplicationFilters(supabase, f);
  if (appCompanyIds) {
    if (appCompanyIds.length === 0) return [];
    query = query.in("id", appCompanyIds);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data.map(({ applications, ...company }) => ({
    ...company,
    application_count: applications.length,
    top_status: mostAdvancedStatus(applications.map((a) => a.status)),
  }));
}

export type CompanyListItem = Awaited<ReturnType<typeof getCompanies>>[number];

export async function getCompany(supabase: ServerSupabase, id: string) {
  const { data, error } = await supabase.from("companies").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data;
}
