"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { fail, ok, type ActionResult } from "@/lib/actions/result";
import { getSiteUrl } from "@/lib/site-url";
import { safeNext } from "@/lib/safe-next";
import {
  forgotPasswordSchema,
  resetPasswordSchema,
  signInSchema,
  signUpSchema,
} from "@/lib/validations/auth";

function invalid<T>(error: z.ZodError): ActionResult<T> {
  return fail("Please fix the highlighted fields.", z.flattenError(error).fieldErrors);
}

export async function signInWithPassword(input: unknown): Promise<ActionResult<{ next: string }>> {
  const parsed = signInSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });
  if (error) {
    if (error.code === "email_not_confirmed") {
      return fail("Please confirm your email first. Check your inbox for the link.");
    }
    return fail("Invalid email or password.");
  }
  return ok({ next: safeNext(parsed.data.next) });
}

export async function signUp(
  input: unknown,
): Promise<ActionResult<{ needsConfirmation: boolean }>> {
  const parsed = signUpSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const supabase = await createClient();
  const site = await getSiteUrl();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { full_name: parsed.data.fullName },
      emailRedirectTo: `${site}/auth/callback?next=/app`,
    },
  });
  if (error) {
    if (error.code === "user_already_exists")
      return fail("An account with this email already exists.");
    if (error.code === "weak_password") return fail("That password is too weak.");
    console.error("[signUp]", error);
    return fail("Could not create your account. Please try again.");
  }
  return ok({ needsConfirmation: !data.session });
}

export async function signInWithGoogle(next?: string): Promise<ActionResult<{ url: string }>> {
  const supabase = await createClient();
  const site = await getSiteUrl();
  const target = safeNext(next);
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${site}/auth/callback?next=${encodeURIComponent(target)}` },
  });
  if (error || !data.url) {
    console.error("[google]", error);
    return fail("Google sign-in is not available right now.");
  }
  return ok({ url: data.url });
}

export async function requestPasswordReset(input: unknown): Promise<ActionResult> {
  const parsed = forgotPasswordSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const supabase = await createClient();
  const site = await getSiteUrl();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${site}/auth/callback?next=/reset-password`,
  });
  // Don't reveal whether the address has an account.
  if (error) console.error("[resetPassword]", error);
  return ok(null);
}

export async function updatePassword(input: unknown): Promise<ActionResult> {
  const parsed = resetPasswordSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return fail("Your reset link has expired. Request a new one.");
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    if (error.code === "same_password") return fail("Choose a password you haven't used before.");
    return fail("Could not update your password.");
  }
  return ok(null);
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
