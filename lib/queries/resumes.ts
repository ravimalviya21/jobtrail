import "server-only";
import type { ServerSupabase } from "@/lib/supabase/server";

export type ResumeStats = {
  applications: number;
  applied: number;
  responses: number;
  interviews: number;
  offers: number;
};
const EMPTY: ResumeStats = { applications: 0, applied: 0, responses: 0, interviews: 0, offers: 0 };

export async function getResumes(supabase: ServerSupabase) {
  const [{ data: resumes, error }, { data: stats, error: statsError }] = await Promise.all([
    supabase
      .from("resume_versions")
      .select(
        "id, name, description, tags, file_path, file_name, file_size, external_url, is_default, is_sample, created_at, extracted_text",
      )
      .order("is_default", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase.from("resume_version_stats").select("*"),
  ]);
  if (error) throw error;
  if (statsError) throw statsError;
  const byId = new Map((stats ?? []).map((s) => [s.resume_version_id, s]));
  return (resumes ?? []).map(({ extracted_text, ...r }) => {
    const s = byId.get(r.id);
    return {
      ...r,
      has_text: Boolean(extracted_text && extracted_text.trim()),
      stats: s
        ? {
            applications: s.applications ?? 0,
            applied: s.applied ?? 0,
            responses: s.responses ?? 0,
            interviews: s.interviews ?? 0,
            offers: s.offers ?? 0,
          }
        : EMPTY,
    };
  });
}

export type ResumeListItem = Awaited<ReturnType<typeof getResumes>>[number];

export async function getResume(supabase: ServerSupabase, id: string) {
  const { data, error } = await supabase
    .from("resume_versions")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

/** Short-lived signed URL for the private PDF (null if no file). */
export async function signedResumeUrl(
  supabase: ServerSupabase,
  path: string | null,
  opts: { expiresIn?: number; download?: string } = {},
) {
  if (!path) return null;
  const { data, error } = await supabase.storage
    .from("resumes")
    .createSignedUrl(
      path,
      opts.expiresIn ?? 600,
      opts.download ? { download: opts.download } : undefined,
    );
  if (error) {
    console.error("[signed url]", error);
    return null;
  }
  return data.signedUrl;
}

/** Response rate = share of sent applications that moved past "applied". */
export function responseRate(s: ResumeStats) {
  return s.applied > 0 ? s.responses / s.applied : null;
}
