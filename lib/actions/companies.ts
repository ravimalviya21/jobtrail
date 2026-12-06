"use server";

import { authedAction, dbError } from "@/lib/actions/safe-action";
import { fail, ok } from "@/lib/actions/result";
import { revalidateApp } from "@/lib/actions/revalidate";
import { idSchema } from "@/lib/validations/common";
import { companySchema, updateCompanySchema } from "@/lib/validations/company";

export async function createCompany(input: unknown) {
  return authedAction(companySchema, input, async (data, { supabase, user }) => {
    const { data: row, error } = await supabase
      .from("companies")
      .insert({ ...data, user_id: user.id })
      .select("id, name")
      .single();
    if (error) {
      if (error.code === "23505") return fail("You already track a company with that name.");
      return fail(dbError(error, "Could not save the company."));
    }
    revalidateApp();
    return ok(row);
  });
}

export async function updateCompany(input: unknown) {
  return authedAction(updateCompanySchema, input, async ({ id, ...data }, { supabase }) => {
    const { data: row, error } = await supabase
      .from("companies")
      .update(data)
      .eq("id", id)
      .select("id, name")
      .maybeSingle();
    if (error) {
      if (error.code === "23505") return fail("You already track a company with that name.");
      return fail(dbError(error, "Could not save the company."));
    }
    if (!row) return fail("Company not found.");
    revalidateApp();
    return ok(row);
  });
}

export async function deleteCompany(input: unknown) {
  return authedAction(idSchema, input, async ({ id }, { supabase }) => {
    const { error, count } = await supabase
      .from("companies")
      .delete({ count: "exact" })
      .eq("id", id);
    if (error) return fail(dbError(error, "Could not delete the company."));
    if (!count) return fail("Company not found.");
    revalidateApp();
    return ok(null);
  });
}
