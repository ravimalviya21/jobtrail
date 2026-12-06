import "server-only";
import type { ContactRole } from "@/lib/constants";
import { sanitizeOrTerm } from "@/lib/queries/postgrest";
import type { ServerSupabase } from "@/lib/supabase/server";

export const CONTACT_SELECT = `
  id, name, role, email, phone, linkedin_url, notes, last_contacted_on, company_id, created_at,
  company:companies!contacts_company_fk ( id, name ),
  links:application_contacts!application_contacts_contact_fk (
    is_referrer,
    application:applications!application_contacts_application_fk ( id, role_title, status )
  )
`;

export type ContactFilters = {
  q?: string;
  role?: ContactRole[];
  company?: string[];
  referrer?: boolean;
};

export async function getContacts(supabase: ServerSupabase, f: ContactFilters = {}) {
  let q = supabase.from("contacts").select(CONTACT_SELECT).order("name").limit(2000);
  if (f.q) {
    const term = sanitizeOrTerm(f.q).replace(/[%_]/g, " ");
    q = q.or(`name.ilike.%${term}%,email.ilike.%${term}%,notes.ilike.%${term}%`);
  }
  if (f.role?.length) q = q.in("role", f.role);
  if (f.company?.length) q = q.in("company_id", f.company);
  const { data, error } = await q;
  if (error) throw error;
  const rows = data ?? [];
  return f.referrer
    ? rows.filter((c) => c.role === "referrer" || c.links.some((l) => l.is_referrer))
    : rows;
}

export type ContactItem = Awaited<ReturnType<typeof getContacts>>[number];

/** Contacts linked to one application, with the referrer flag. */
export async function getApplicationContacts(supabase: ServerSupabase, applicationId: string) {
  const { data, error } = await supabase
    .from("application_contacts")
    .select(
      `is_referrer, contact:contacts!application_contacts_contact_fk (
        id, name, role, email, phone, linkedin_url, notes, last_contacted_on, company_id,
        company:companies!contacts_company_fk ( id, name )
      )`,
    )
    .eq("application_id", applicationId)
    .order("is_referrer", { ascending: false })
    .order("created_at");
  if (error) throw error;
  return (data ?? []).flatMap((r) =>
    r.contact ? [{ ...r.contact, is_referrer: r.is_referrer }] : [],
  );
}

export type ApplicationContact = Awaited<ReturnType<typeof getApplicationContacts>>[number];
