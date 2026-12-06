import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

/** The signed-in user's profile row (one query per request). */
export const getProfile = cache(async () => {
  const supabase = await createClient();
  const { data, error } = await supabase.from("profiles").select("*").maybeSingle();
  if (error) throw error;
  return data;
});

/** What the onboarding checklist needs: counts, and whether any sample rows exist. */
export async function getOnboardingState() {
  const supabase = await createClient();
  const head = { count: "exact", head: true } as const;
  const [resumes, companies, applications, sample] = await Promise.all([
    supabase.from("resume_versions").select("id", head),
    supabase.from("companies").select("id", head),
    supabase.from("applications").select("id", head),
    supabase.from("companies").select("id", head).eq("is_sample", true),
  ]);
  for (const r of [resumes, companies, applications, sample]) if (r.error) throw r.error;
  return {
    resumes: resumes.count ?? 0,
    companies: companies.count ?? 0,
    applications: applications.count ?? 0,
    hasSample: (sample.count ?? 0) > 0,
  };
}
