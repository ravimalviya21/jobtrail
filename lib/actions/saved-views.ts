"use server";

import { authedAction, dbError } from "@/lib/actions/safe-action";
import { fail, ok } from "@/lib/actions/result";
import { revalidateApp } from "@/lib/actions/revalidate";
import { filtersToRecord, parseFilters } from "@/lib/filters";
import { idSchema } from "@/lib/validations/common";
import { savedViewSchema } from "@/lib/validations/saved-view";

export async function createSavedView(input: unknown) {
  return authedAction(
    savedViewSchema,
    input,
    async ({ name, page, params }, { supabase, user }) => {
      const clean = filtersToRecord(parseFilters(params));
      const { data, error } = await supabase
        .from("saved_views")
        .upsert(
          { user_id: user.id, name, page, params: clean },
          { onConflict: "user_id,page,name" },
        )
        .select("id, name, page, params")
        .single();
      if (error) return fail(dbError(error, "Could not save the view."));
      revalidateApp();
      return ok(data);
    },
  );
}

export async function deleteSavedView(input: unknown) {
  return authedAction(idSchema, input, async ({ id }, { supabase }) => {
    const { error } = await supabase.from("saved_views").delete().eq("id", id);
    if (error) return fail(dbError(error, "Could not delete the view."));
    revalidateApp();
    return ok(null);
  });
}
