import "server-only";
import type { ActionContext } from "@/lib/actions/safe-action";
import { escapeLike } from "@/lib/queries/postgrest";

/**
 * Finds a company by name (case-insensitive) or creates it. Used by inline
 * create in the application form and by CSV import.
 */
export async function findOrCreateCompany(
  ctx: ActionContext,
  name: string,
): Promise<{ id: string; created: boolean }> {
  const trimmed = name.trim();
  const { data: existing, error } = await ctx.supabase
    .from("companies")
    .select("id")
    .ilike("name", escapeLike(trimmed))
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  if (existing) return { id: existing.id, created: false };

  const { data: created, error: insertError } = await ctx.supabase
    .from("companies")
    .insert({ name: trimmed, user_id: ctx.user.id })
    .select("id")
    .single();
  if (insertError) {
    // Lost a race with a concurrent insert: read it back.
    if (insertError.code === "23505") return findOrCreateCompany(ctx, trimmed);
    throw insertError;
  }
  return { id: created.id, created: true };
}
