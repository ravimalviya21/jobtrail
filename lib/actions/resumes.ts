"use server";

import { authedAction, dbError, type ActionContext } from "@/lib/actions/safe-action";
import { fail, ok, type ActionResult } from "@/lib/actions/result";
import { revalidateApp } from "@/lib/actions/revalidate";
import { extractPdfText } from "@/lib/pdf";
import { idSchema } from "@/lib/validations/common";
import {
  checkResumeFile,
  resumeFieldsSchema,
  safePdfName,
  updateResumeFieldsSchema,
} from "@/lib/validations/resume";

const BUCKET = "resumes";

function fieldsFrom(formData: FormData) {
  const out: Record<string, unknown> = {};
  for (const [k, v] of formData.entries()) if (typeof v === "string") out[k] = v;
  return out;
}

function fileFrom(formData: FormData): File | null {
  const f = formData.get("file");
  return f instanceof File && f.size > 0 ? f : null;
}

type Uploaded = { path: string; size: number; name: string; text: string | null };

/** Validates and uploads a PDF to {user_id}/{resume_id}/{filename}. */
async function uploadPdf(
  ctx: ActionContext,
  resumeId: string,
  file: File,
): Promise<ActionResult<Uploaded>> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const check = checkResumeFile(file, bytes.subarray(0, 4));
  if (!check.ok) return fail(check.error);
  const name = safePdfName(file.name);
  const path = `${ctx.user.id}/${resumeId}/${name}`;
  const { error } = await ctx.supabase.storage
    .from(BUCKET)
    .upload(path, bytes, { contentType: "application/pdf", upsert: true });
  if (error) {
    console.error("[resume upload]", error);
    return fail("Upload failed. Please try again.");
  }
  return ok({ path, size: file.size, name, text: await extractPdfText(bytes) });
}

/** Only one default per user: clear the others first (also enforced by a unique index). */
async function clearOtherDefaults(ctx: ActionContext, keepId: string) {
  const { error } = await ctx.supabase
    .from("resume_versions")
    .update({ is_default: false })
    .eq("is_default", true)
    .neq("id", keepId);
  if (error) throw error;
}

export async function createResume(formData: FormData) {
  return authedAction(resumeFieldsSchema, fieldsFrom(formData), async (data, ctx) => {
    const file = fileFrom(formData);
    if (!file && !data.external_url) return fail("Upload a PDF, paste a link, or both.");

    const id = crypto.randomUUID();
    let uploaded: Uploaded | null = null;
    if (file) {
      const res = await uploadPdf(ctx, id, file);
      if (!res.ok) return res;
      uploaded = res.data;
    }

    if (data.is_default) await clearOtherDefaults(ctx, id);
    const { error } = await ctx.supabase.from("resume_versions").insert({
      id,
      user_id: ctx.user.id,
      name: data.name,
      description: data.description,
      tags: data.tags,
      external_url: data.external_url,
      is_default: data.is_default,
      file_path: uploaded?.path ?? null,
      file_name: uploaded?.name ?? null,
      file_size: uploaded?.size ?? null,
      extracted_text: uploaded?.text ?? data.resume_text,
    });
    if (error) {
      if (uploaded) await ctx.supabase.storage.from(BUCKET).remove([uploaded.path]);
      return fail(dbError(error, "Could not save the resume."));
    }
    revalidateApp();
    return ok({ id, extracted: Boolean(uploaded?.text), uploaded: Boolean(uploaded) });
  });
}

export async function updateResume(formData: FormData) {
  return authedAction(updateResumeFieldsSchema, fieldsFrom(formData), async (data, ctx) => {
    const { data: current, error: readError } = await ctx.supabase
      .from("resume_versions")
      .select("id, file_path, file_name, file_size, extracted_text")
      .eq("id", data.id)
      .maybeSingle();
    if (readError) return fail(dbError(readError));
    if (!current) return fail("Resume not found.");

    const file = fileFrom(formData);
    let uploaded: Uploaded | null = null;
    if (file) {
      const res = await uploadPdf(ctx, data.id, file);
      if (!res.ok) return res;
      uploaded = res.data;
    }

    const dropFile = data.remove_file && !uploaded;
    const filePath = uploaded?.path ?? (dropFile ? null : current.file_path);
    if (!filePath && !data.external_url) {
      if (uploaded) await ctx.supabase.storage.from(BUCKET).remove([uploaded.path]);
      return fail("A resume needs a PDF or a link.");
    }

    if (data.is_default) await clearOtherDefaults(ctx, data.id);
    const { error } = await ctx.supabase
      .from("resume_versions")
      .update({
        name: data.name,
        description: data.description,
        tags: data.tags,
        external_url: data.external_url,
        is_default: data.is_default,
        file_path: filePath,
        file_name: uploaded?.name ?? (dropFile ? null : current.file_name),
        file_size: uploaded?.size ?? (dropFile ? null : current.file_size),
        // A new PDF's text wins; otherwise keep whatever the user edited/pasted.
        extracted_text: uploaded?.text ?? data.resume_text,
      })
      .eq("id", data.id);
    if (error) return fail(dbError(error, "Could not save the resume."));

    // Remove the old object if it was replaced (different name) or dropped.
    if (current.file_path && current.file_path !== filePath) {
      await ctx.supabase.storage.from(BUCKET).remove([current.file_path]);
    }
    revalidateApp();
    return ok({ id: data.id });
  });
}

export async function setDefaultResume(input: unknown) {
  return authedAction(idSchema, input, async ({ id }, ctx) => {
    await clearOtherDefaults(ctx, id);
    const { error, count } = await ctx.supabase
      .from("resume_versions")
      .update({ is_default: true }, { count: "exact" })
      .eq("id", id);
    if (error) return fail(dbError(error));
    if (!count) return fail("Resume not found.");
    revalidateApp();
    return ok(null);
  });
}

/**
 * Deletes a version. Applications that used it keep existing with
 * resume_version_id = null (FK ON DELETE SET NULL); the PDF is removed too.
 */
export async function deleteResume(input: unknown) {
  return authedAction(idSchema, input, async ({ id }, ctx) => {
    const { data: row, error } = await ctx.supabase
      .from("resume_versions")
      .select("file_path")
      .eq("id", id)
      .maybeSingle();
    if (error) return fail(dbError(error));
    if (!row) return fail("Resume not found.");

    const { count: detached } = await ctx.supabase
      .from("applications")
      .select("id", { count: "exact", head: true })
      .eq("resume_version_id", id);

    const { error: delError } = await ctx.supabase.from("resume_versions").delete().eq("id", id);
    if (delError) return fail(dbError(delError, "Could not delete the resume."));
    if (row.file_path) {
      const { error: rmError } = await ctx.supabase.storage.from(BUCKET).remove([row.file_path]);
      if (rmError) console.error("[resume delete] storage", rmError);
    }
    revalidateApp();
    return ok({ detached: detached ?? 0 });
  });
}
