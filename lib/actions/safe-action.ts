import "server-only";
import type { User } from "@supabase/supabase-js";
import { z } from "zod";
import { createClient, type ServerSupabase } from "@/lib/supabase/server";
import { fail, type ActionResult } from "@/lib/actions/result";

export type ActionContext = { supabase: ServerSupabase; user: User };

/**
 * Wraps a Server Action body: checks the session, validates input with Zod,
 * and converts unexpected errors into a typed failure.
 */
export async function authedAction<S extends z.ZodType, T>(
  schema: S,
  input: unknown,
  fn: (data: z.output<S>, ctx: ActionContext) => Promise<ActionResult<T>>,
): Promise<ActionResult<T>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return fail("Your session has expired. Please log in again.");

  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return fail("Please fix the highlighted fields.", z.flattenError(parsed.error).fieldErrors);
  }

  try {
    return await fn(parsed.data, { supabase, user });
  } catch (error) {
    console.error("[action]", error);
    return fail("Something went wrong. Please try again.");
  }
}

/** Maps a PostgREST error to a user-facing message. */
export function dbError(error: { code?: string; message: string }, fallback = "Database error") {
  if (error.code === "23505") return "That already exists.";
  if (error.code === "23503") return "A related record no longer exists.";
  if (error.code === "23514") return "Some values are not allowed.";
  console.error("[db]", error);
  return fallback;
}
