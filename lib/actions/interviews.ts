"use server";

import { authedAction, dbError } from "@/lib/actions/safe-action";
import { fail, ok } from "@/lib/actions/result";
import { revalidateApp } from "@/lib/actions/revalidate";
import { idSchema } from "@/lib/validations/common";
import {
  interviewOutcomeSchema,
  interviewSchema,
  updateInterviewSchema,
} from "@/lib/validations/interview";

export async function createInterview(input: unknown) {
  return authedAction(interviewSchema, input, async (data, { supabase, user }) => {
    const { data: row, error } = await supabase
      .from("interview_rounds")
      .insert({ ...data, user_id: user.id })
      .select("id")
      .single();
    if (error) return fail(dbError(error, "Could not save the interview round."));
    revalidateApp();
    return ok(row);
  });
}

export async function updateInterview(input: unknown) {
  return authedAction(updateInterviewSchema, input, async ({ id, ...data }, { supabase }) => {
    const { data: row, error } = await supabase
      .from("interview_rounds")
      .update(data)
      .eq("id", id)
      .select("id")
      .maybeSingle();
    if (error) return fail(dbError(error, "Could not save the interview round."));
    if (!row) return fail("Interview round not found.");
    revalidateApp();
    return ok(row);
  });
}

export async function setInterviewOutcome(input: unknown) {
  return authedAction(interviewOutcomeSchema, input, async ({ id, outcome }, { supabase }) => {
    const { data: row, error } = await supabase
      .from("interview_rounds")
      .update({ outcome })
      .eq("id", id)
      .select("id")
      .maybeSingle();
    if (error) return fail(dbError(error, "Could not update the outcome."));
    if (!row) return fail("Interview round not found.");
    revalidateApp();
    return ok(row);
  });
}

export async function deleteInterview(input: unknown) {
  return authedAction(idSchema, input, async ({ id }, { supabase }) => {
    const { error, count } = await supabase
      .from("interview_rounds")
      .delete({ count: "exact" })
      .eq("id", id);
    if (error) return fail(dbError(error, "Could not delete the interview round."));
    if (!count) return fail("Interview round not found.");
    revalidateApp();
    return ok(null);
  });
}
