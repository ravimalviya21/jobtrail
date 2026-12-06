"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { authedAction, dbError } from "@/lib/actions/safe-action";
import { fail, ok } from "@/lib/actions/result";
import { revalidateApp } from "@/lib/actions/revalidate";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { deleteAccountSchema, profileSchema } from "@/lib/validations/settings";

export async function updateProfile(input: unknown) {
  return authedAction(profileSchema, input, async (data, { supabase, user }) => {
    const { error } = await supabase.from("profiles").update(data).eq("id", user.id);
    if (error) return fail(dbError(error, "Could not save your settings."));
    // Keep the auth metadata name in step (used by emails and as a fallback).
    await supabase.auth.updateUser({ data: { full_name: data.full_name ?? "" } });
    revalidateApp();
    return ok(null);
  });
}

const empty = z.object({});

export async function loadSampleData(input: unknown = {}) {
  return authedAction(empty, input, async (_data, { supabase }) => {
    const { error } = await supabase.rpc("load_sample_data");
    if (error) return fail(dbError(error, "Could not load sample data."));
    revalidateApp();
    return ok(null);
  });
}

export async function clearSampleData(input: unknown = {}) {
  return authedAction(empty, input, async (_data, { supabase }) => {
    const { error } = await supabase.rpc("clear_sample_data");
    if (error) return fail(dbError(error, "Could not clear sample data."));
    revalidateApp();
    return ok(null);
  });
}

/** Lists every object under `{uid}/` in the resumes bucket (two levels: `{uid}/{version}/{file}`). */
async function listUserFiles(supabase: Awaited<ReturnType<typeof createClient>>, uid: string) {
  const paths: string[] = [];
  const { data: folders, error } = await supabase.storage
    .from("resumes")
    .list(uid, { limit: 1000 });
  if (error) throw error;
  for (const f of folders ?? []) {
    if (f.id) {
      paths.push(`${uid}/${f.name}`); // a file directly under the user folder
      continue;
    }
    const { data: files, error: e2 } = await supabase.storage
      .from("resumes")
      .list(`${uid}/${f.name}`, { limit: 1000 });
    if (e2) throw e2;
    for (const file of files ?? []) paths.push(`${uid}/${f.name}/${file.name}`);
  }
  return paths;
}

/**
 * Deletes the account: the user's resume files (with their own session, so RLS
 * applies), then the auth user via the service-role client. Every table
 * references auth.users ON DELETE CASCADE, so all rows go with it.
 */
export async function deleteAccount(input: unknown) {
  const res = await authedAction(deleteAccountSchema, input, async (_data, { supabase, user }) => {
    try {
      const paths = await listUserFiles(supabase, user.id);
      for (let i = 0; i < paths.length; i += 100) {
        const { error } = await supabase.storage.from("resumes").remove(paths.slice(i, i + 100));
        if (error) throw error;
      }
    } catch (error) {
      console.error("[delete account] storage", error);
      return fail("Could not delete your resume files. Nothing was deleted; please try again.");
    }

    let admin;
    try {
      admin = createAdminClient();
    } catch {
      return fail(
        "Account deletion isn't configured on this server (SUPABASE_SERVICE_ROLE_KEY is missing).",
      );
    }
    const { error } = await admin.auth.admin.deleteUser(user.id);
    if (error) {
      console.error("[delete account] auth", error);
      return fail(
        "Your files were removed, but the account couldn't be deleted. Please try again.",
      );
    }
    await supabase.auth.signOut();
    return ok(null);
  });
  if (res.ok) redirect("/?deleted=1");
  return res;
}
