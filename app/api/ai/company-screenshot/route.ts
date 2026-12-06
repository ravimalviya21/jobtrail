import { NextResponse } from "next/server";
import { AiError } from "@/lib/ai/client";
import {
  SCREENSHOT_DAILY_LIMIT,
  SCREENSHOT_MAX_BYTES,
  sniffImageType,
} from "@/lib/ai/company-extract";
import { extractCompaniesFromScreenshot } from "@/lib/ai/company-screenshot";
import { revalidateApp } from "@/lib/actions/revalidate";
import { isAiConfigured } from "@/lib/env.server";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 120;

const fail = (error: string, status: number, extra?: Record<string, unknown>) =>
  NextResponse.json({ ok: false, error, ...extra }, { status });

type Saved = { id: string; name: string };

/**
 * POST /api/ai/company-screenshot (multipart, field "file": PNG/JPEG/WebP/GIF ≤ 5 MB)
 * Reads the companies shown in a screenshot with Claude and adds the new ones to the
 * user's list. Companies already tracked (case-insensitive name) are returned as
 * `existing` and left unchanged. The image is not stored.
 */
export async function POST(request: Request) {
  if (!isAiConfigured()) return fail("AI is not configured.", 503);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return fail("Unauthorized", 401);

  let file: FormDataEntryValue | null;
  try {
    file = (await request.formData()).get("file");
  } catch {
    return fail("Send the screenshot as multipart form data.", 400);
  }
  if (!(file instanceof File) || file.size === 0)
    return fail("Choose a screenshot to upload.", 400);
  if (file.size > SCREENSHOT_MAX_BYTES) return fail("The screenshot must be 5 MB or smaller.", 413);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const mediaType = sniffImageType(bytes);
  if (!mediaType) return fail("Upload a PNG, JPEG, WebP or GIF image.", 415);

  // Rate limit: attempts in the last 24 hours (RLS scopes the count to this user).
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { count, error: countError } = await supabase
    .from("ai_usage_events")
    .select("id", { count: "exact", head: true })
    .eq("kind", "company_screenshot")
    .gte("created_at", since);
  if (countError) return fail("Could not check your AI usage.", 500);
  const used = count ?? 0;
  if (used >= SCREENSHOT_DAILY_LIMIT) {
    return fail(
      `You've used all ${SCREENSHOT_DAILY_LIMIT} screenshot imports for the last 24 hours. Try again later.`,
      429,
      { used },
    );
  }

  const { data: existingRows, error: listError } = await supabase
    .from("companies")
    .select("id, name, domain_industry");
  if (listError) return fail("Could not load your companies.", 500);
  const byName = new Map(existingRows.map((c) => [c.name.trim().toLowerCase(), c]));
  const industries = [
    ...new Set(existingRows.map((c) => c.domain_industry?.trim()).filter((d): d is string => !!d)),
  ];

  // Count the attempt before calling the API, so failed or empty calls still use quota.
  const { error: usageError } = await supabase
    .from("ai_usage_events")
    .insert({ kind: "company_screenshot", user_id: user.id });
  if (usageError) return fail("Could not record AI usage.", 500);

  let companies;
  try {
    companies = await extractCompaniesFromScreenshot(
      { base64: Buffer.from(bytes).toString("base64"), mediaType },
      industries,
    );
  } catch (error) {
    if (error instanceof AiError) return fail(error.message, error.status);
    console.error("[ai] screenshot unexpected", error);
    return fail("Something went wrong. Please try again.", 500);
  }
  if (companies.length === 0) {
    return fail(
      "No company found in this screenshot. Try one that shows the company name clearly.",
      422,
      { used: used + 1 },
    );
  }

  const created: Saved[] = [];
  const existing: Saved[] = [];
  for (const company of companies) {
    const match = byName.get(company.name.toLowerCase());
    if (match) {
      existing.push({ id: match.id, name: match.name });
      continue;
    }
    const { data: row, error } = await supabase
      .from("companies")
      .insert({ ...company, user_id: user.id })
      .select("id, name")
      .single();
    if (row) {
      created.push(row);
      byName.set(row.name.toLowerCase(), { ...row, domain_industry: null });
    } else if (error?.code === "23505") {
      // Added concurrently (another tab); report it as existing.
      const { data: dup } = await supabase
        .from("companies")
        .select("id, name")
        .ilike("name", company.name.replace(/[\\%_]/g, "\\$&"))
        .maybeSingle();
      if (dup) existing.push(dup);
    } else {
      console.error("[ai] screenshot insert", error);
      return fail("Couldn't save the companies. Please try again.", 500, { created, existing });
    }
  }

  if (created.length) revalidateApp();
  return NextResponse.json({ ok: true, data: { created, existing }, used: used + 1 });
}
