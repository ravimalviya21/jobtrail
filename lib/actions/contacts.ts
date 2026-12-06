"use server";

import { authedAction, dbError } from "@/lib/actions/safe-action";
import { fail, ok } from "@/lib/actions/result";
import { revalidateApp } from "@/lib/actions/revalidate";
import { idSchema } from "@/lib/validations/common";
import {
  contactSchema,
  linkContactSchema,
  markContactedSchema,
  unlinkContactSchema,
  updateContactSchema,
} from "@/lib/validations/contact";

export async function createContact(input: unknown) {
  return authedAction(contactSchema, input, async (data, { supabase, user }) => {
    const { data: row, error } = await supabase
      .from("contacts")
      .insert({ ...data, user_id: user.id })
      .select("id, name")
      .single();
    if (error) return fail(dbError(error, "Could not save the contact."));
    revalidateApp();
    return ok(row);
  });
}

export async function updateContact(input: unknown) {
  return authedAction(updateContactSchema, input, async ({ id, ...data }, { supabase }) => {
    const { data: row, error } = await supabase
      .from("contacts")
      .update(data)
      .eq("id", id)
      .select("id, name")
      .maybeSingle();
    if (error) return fail(dbError(error, "Could not save the contact."));
    if (!row) return fail("Contact not found.");
    revalidateApp();
    return ok(row);
  });
}

export async function deleteContact(input: unknown) {
  return authedAction(idSchema, input, async ({ id }, { supabase }) => {
    const { error, count } = await supabase
      .from("contacts")
      .delete({ count: "exact" })
      .eq("id", id);
    if (error) return fail(dbError(error, "Could not delete the contact."));
    if (!count) return fail("Contact not found.");
    revalidateApp();
    return ok(null);
  });
}

/** Sets last_contacted_on (the client passes its local "today"). */
export async function markContacted(input: unknown) {
  return authedAction(markContactedSchema, input, async ({ id, on }, { supabase }) => {
    const { data: row, error } = await supabase
      .from("contacts")
      .update({ last_contacted_on: on })
      .eq("id", id)
      .select("id")
      .maybeSingle();
    if (error) return fail(dbError(error, "Could not update the contact."));
    if (!row) return fail("Contact not found.");
    revalidateApp();
    return ok(row);
  });
}

/** Links a contact to an application, or updates the referrer flag if already linked. */
export async function linkContact(input: unknown) {
  return authedAction(linkContactSchema, input, async (data, { supabase, user }) => {
    const { error } = await supabase
      .from("application_contacts")
      .upsert({ ...data, user_id: user.id }, { onConflict: "application_id,contact_id" });
    if (error) return fail(dbError(error, "Could not link the contact."));
    revalidateApp();
    return ok(null);
  });
}

export async function unlinkContact(input: unknown) {
  return authedAction(unlinkContactSchema, input, async (data, { supabase }) => {
    const { error } = await supabase
      .from("application_contacts")
      .delete()
      .eq("application_id", data.application_id)
      .eq("contact_id", data.contact_id);
    if (error) return fail(dbError(error, "Could not unlink the contact."));
    revalidateApp();
    return ok(null);
  });
}
