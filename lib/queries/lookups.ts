import "server-only";
import type { ServerSupabase } from "@/lib/supabase/server";

const sortCi = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: "base" });

/**
 * Small reference lists used across forms and filter bars (loaded once in the
 * app layout): companies, resumes, contacts, and distinct industries/locations/tags.
 */
export async function getLookups(supabase: ServerSupabase) {
  const [companies, resumes, contacts, appLocations] = await Promise.all([
    supabase
      .from("companies")
      .select("id, name, domain_industry, locations, hq_location, tags")
      .order("name")
      .limit(2000),
    supabase
      .from("resume_versions")
      .select("id, name, is_default, file_path, external_url")
      .order("is_default", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase.from("contacts").select("id, name, role, company_id").order("name").limit(2000),
    supabase.from("applications").select("location").not("location", "is", null).limit(2000),
  ]);
  for (const r of [companies, resumes, contacts, appLocations]) if (r.error) throw r.error;

  const uniq = (values: (string | null | undefined)[]) =>
    Array.from(new Set(values.filter((v): v is string => Boolean(v && v.trim())))).sort(sortCi);

  const companyRows = companies.data ?? [];
  return {
    companies: companyRows.map(({ id, name }) => ({ id, name })),
    resumes: resumes.data ?? [],
    contacts: contacts.data ?? [],
    domains: uniq(companyRows.map((c) => c.domain_industry)),
    locations: uniq([
      ...companyRows.flatMap((c) => c.locations),
      ...companyRows.map((c) => c.hq_location),
      ...(appLocations.data ?? []).map((a) => a.location),
    ]),
    tags: uniq(companyRows.flatMap((c) => c.tags)),
  };
}

export type Lookups = Awaited<ReturnType<typeof getLookups>>;
