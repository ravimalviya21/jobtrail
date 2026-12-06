"use server";

import { z } from "zod";
import { authedAction } from "@/lib/actions/safe-action";
import { fail, ok } from "@/lib/actions/result";
import type { ApplicationStatus, ContactRole } from "@/lib/constants";
import { escapeLike } from "@/lib/queries/postgrest";

const searchSchema = z.object({ q: z.string().trim().min(1).max(100) });

export type SearchResults = {
  companies: { id: string; name: string; domain_industry: string | null }[];
  applications: { id: string; role_title: string; status: ApplicationStatus; company: string }[];
  contacts: { id: string; name: string; role: ContactRole; company: string | null }[];
};

/** Top-bar search across companies, roles (and their company names) and contacts. */
export async function globalSearch(input: unknown) {
  return authedAction(searchSchema, input, async ({ q }, { supabase }) => {
    const like = `%${escapeLike(q)}%`;
    const [companies, roles, byCompany, contacts] = await Promise.all([
      supabase
        .from("companies")
        .select("id, name, domain_industry")
        .ilike("name", like)
        .order("name")
        .limit(6),
      supabase
        .from("applications")
        .select("id, role_title, status, company:companies!applications_company_fk ( name )")
        .ilike("role_title", like)
        .order("last_activity_at", { ascending: false })
        .limit(8),
      supabase
        .from("applications")
        .select("id, role_title, status, company:companies!applications_company_fk!inner ( name )")
        .ilike("company.name", like)
        .order("last_activity_at", { ascending: false })
        .limit(8),
      supabase
        .from("contacts")
        .select("id, name, role, company:companies!contacts_company_fk ( name )")
        .ilike("name", like)
        .order("name")
        .limit(6),
    ]);
    const err = companies.error ?? roles.error ?? byCompany.error ?? contacts.error;
    if (err) {
      console.error("[search]", err);
      return fail("Search failed.");
    }
    const seen = new Set<string>();
    const applications = [...(roles.data ?? []), ...(byCompany.data ?? [])]
      .filter((a) => (seen.has(a.id) ? false : (seen.add(a.id), true)))
      .slice(0, 8)
      .map((a) => ({
        id: a.id,
        role_title: a.role_title,
        status: a.status,
        company: a.company?.name ?? "",
      }));
    const results: SearchResults = {
      companies: companies.data ?? [],
      applications,
      contacts: (contacts.data ?? []).map((c) => ({
        id: c.id,
        name: c.name,
        role: c.role,
        company: c.company?.name ?? null,
      })),
    };
    return ok(results);
  });
}
