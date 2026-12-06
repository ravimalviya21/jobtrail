import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { signedResumeUrl } from "@/lib/queries/resumes";

/** Redirects to a 60-second signed download URL for the caller's own resume PDF. */
export async function GET(_req: NextRequest, ctx: RouteContext<"/api/resumes/[id]/download">) {
  const { id } = await ctx.params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: resume } = await supabase
    .from("resume_versions")
    .select("file_path, file_name")
    .eq("id", id)
    .maybeSingle();
  if (!resume?.file_path) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const url = await signedResumeUrl(supabase, resume.file_path, {
    expiresIn: 60,
    download: resume.file_name ?? "resume.pdf",
  });
  if (!url)
    return NextResponse.json({ error: "Could not create a download link" }, { status: 500 });
  return NextResponse.redirect(url);
}
