"use server";

import { z } from "zod";
import { authedAction, dbError, type ActionContext } from "@/lib/actions/safe-action";
import { fail, ok } from "@/lib/actions/result";
import { revalidateApp } from "@/lib/actions/revalidate";
import { findOrCreateCompany } from "@/lib/actions/company-helpers";
import { APPLICATION_STATUSES } from "@/lib/constants";
import { idsSchema, optionalDate, uuid } from "@/lib/validations/common";
import {
  applicationSchema,
  bulkStatusSchema,
  updateApplicationSchema,
  type ApplicationInput,
} from "@/lib/validations/application";

async function toRow(ctx: ActionContext, input: ApplicationInput) {
  const { new_company_name, company_id, ...rest } = input;
  const companyId = company_id ?? (await findOrCreateCompany(ctx, new_company_name!)).id;
  return { ...rest, company_id: companyId };
}

export async function createApplication(input: unknown) {
  return authedAction(applicationSchema, input, async (data, ctx) => {
    const row = await toRow(ctx, data);
    // New cards go to the top of their Kanban column.
    const { data: top } = await ctx.supabase
      .from("applications")
      .select("position")
      .eq("status", row.status)
      .order("position", { ascending: true })
      .limit(1)
      .maybeSingle();
    const { data: created, error } = await ctx.supabase
      .from("applications")
      .insert({ ...row, user_id: ctx.user.id, position: (top?.position ?? 1) - 1 })
      .select("id")
      .single();
    if (error) return fail(dbError(error, "Could not save the application."));
    revalidateApp();
    return ok(created);
  });
}

export async function updateApplication(input: unknown) {
  return authedAction(updateApplicationSchema, input, async ({ id, ...data }, ctx) => {
    const row = await toRow(ctx, data);
    const { data: updated, error } = await ctx.supabase
      .from("applications")
      .update(row)
      .eq("id", id)
      .select("id")
      .maybeSingle();
    if (error) return fail(dbError(error, "Could not save the application."));
    if (!updated) return fail("Application not found.");
    revalidateApp();
    return ok(updated);
  });
}

export async function deleteApplications(input: unknown) {
  return authedAction(idsSchema, input, async ({ ids }, { supabase }) => {
    const { error, count } = await supabase
      .from("applications")
      .delete({ count: "exact" })
      .in("id", ids);
    if (error) return fail(dbError(error, "Could not delete."));
    revalidateApp();
    return ok({ deleted: count ?? 0 });
  });
}

export async function bulkUpdateStatus(input: unknown) {
  return authedAction(bulkStatusSchema, input, async ({ ids, status }, { supabase }) => {
    const { error, count } = await supabase
      .from("applications")
      .update({ status }, { count: "exact" })
      .in("id", ids);
    if (error) return fail(dbError(error, "Could not update status."));
    revalidateApp();
    return ok({ updated: count ?? 0 });
  });
}

const statusSchema = z.object({ id: uuid, status: z.enum(APPLICATION_STATUSES) });

export async function updateApplicationStatus(input: unknown) {
  return authedAction(statusSchema, input, async ({ id, status }, { supabase }) => {
    const { error } = await supabase.from("applications").update({ status }).eq("id", id);
    if (error) return fail(dbError(error, "Could not update status."));
    revalidateApp();
    return ok(null);
  });
}

const followupSchema = z.object({ id: uuid, next_followup_on: optionalDate });

/** Sets (or clears) the "Next follow-up" date. */
export async function setNextFollowup(input: unknown) {
  return authedAction(followupSchema, input, async ({ id, next_followup_on }, { supabase }) => {
    const { error } = await supabase.from("applications").update({ next_followup_on }).eq("id", id);
    if (error) return fail(dbError(error, "Could not update the follow-up date."));
    revalidateApp();
    return ok(null);
  });
}

/** "Mark followed up": counts as activity now and clears any scheduled follow-up. */
export async function markFollowedUp(input: unknown) {
  return authedAction(idsSchema, input, async ({ ids }, { supabase }) => {
    const { error, count } = await supabase
      .from("applications")
      .update(
        { last_activity_at: new Date().toISOString(), next_followup_on: null },
        { count: "exact" },
      )
      .in("id", ids);
    if (error) return fail(dbError(error, "Could not update the application."));
    revalidateApp();
    return ok({ updated: count ?? 0 });
  });
}

const moveSchema = z.object({
  id: uuid,
  status: z.enum(APPLICATION_STATUSES),
  orderedIds: z.array(uuid).min(1).max(2000),
});

/** Kanban drop: new status (if any) and the destination column's full order. */
export async function moveApplication(input: unknown) {
  return authedAction(moveSchema, input, async ({ id, status, orderedIds }, { supabase }) => {
    if (!orderedIds.includes(id)) return fail("Invalid move.");
    const { error } = await supabase.rpc("move_application", {
      p_id: id,
      p_status: status,
      p_ordered_ids: orderedIds,
    });
    if (error) return fail(dbError(error, "Could not move the card."));
    revalidateApp();
    return ok(null);
  });
}
