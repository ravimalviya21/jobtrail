"use server";

import { z } from "zod";
import { authedAction, dbError, type ActionContext } from "@/lib/actions/safe-action";
import { fail, ok } from "@/lib/actions/result";
import { revalidateApp } from "@/lib/actions/revalidate";
import {
  IMPORT_FIELDS,
  IMPORT_MAX_ROWS,
  IMPORT_TYPES,
  validateRows,
  type ApplicationImportRow,
  type CompanyImportRow,
} from "@/lib/csv/import";

const importSchema = z.object({
  type: z.enum(IMPORT_TYPES),
  /** Rows keyed by import field key (the wizard applies the column mapping first). */
  rows: z
    .array(z.record(z.string(), z.string().max(60000)))
    .min(1, "Nothing to import")
    .max(IMPORT_MAX_ROWS, `At most ${IMPORT_MAX_ROWS} rows per import`),
});

export type ImportResult = {
  imported: number;
  companiesCreated: number;
  skipped: { row: number; reason: string }[];
};

const CHUNK = 500;

async function companyIdsByName(ctx: ActionContext) {
  const map = new Map<string, string>();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await ctx.supabase
      .from("companies")
      .select("id, name")
      .range(from, from + 999);
    if (error) throw error;
    for (const c of data ?? []) map.set(c.name.trim().toLowerCase(), c.id);
    if (!data || data.length < 1000) return map;
  }
}

/** Creates companies whose names don't exist yet (case-insensitive). Returns how many were created. */
async function ensureCompanies(ctx: ActionContext, names: string[], map: Map<string, string>) {
  const missing = new Map<string, string>();
  for (const n of names) {
    const key = n.trim().toLowerCase();
    if (!map.has(key) && !missing.has(key)) missing.set(key, n.trim());
  }
  if (missing.size === 0) return 0;
  const { data, error } = await ctx.supabase
    .from("companies")
    .insert([...missing.values()].map((name) => ({ name, user_id: ctx.user.id })))
    .select("id, name");
  if (error) {
    if (error.code !== "23505") throw error;
    // Another request created one of them meanwhile: reload and try the rest once.
    const fresh = await companyIdsByName(ctx);
    fresh.forEach((v, k) => map.set(k, v));
    return ensureCompanies(
      ctx,
      [...missing.values()].filter((n) => !map.has(n.toLowerCase())),
      map,
    );
  }
  for (const c of data ?? []) map.set(c.name.trim().toLowerCase(), c.id);
  return data?.length ?? 0;
}

export async function importRows(input: unknown) {
  return authedAction(importSchema, input, async ({ type, rows }, ctx) => {
    const identity = Object.fromEntries(IMPORT_FIELDS[type].map((f) => [f.key, f.key]));
    const skipped: ImportResult["skipped"] = [];

    if (type === "applications") {
      const { data: resumes, error: rErr } = await ctx.supabase
        .from("resume_versions")
        .select("id, name");
      if (rErr) return fail(dbError(rErr, "Could not load resume versions."));
      const resumeIds = new Map((resumes ?? []).map((r) => [r.name.trim().toLowerCase(), r.id]));
      const results = validateRows(type, rows, identity, {
        resumeNames: (resumes ?? []).map((r) => r.name),
      });
      const valid: { row: number; data: ApplicationImportRow }[] = [];
      for (const r of results) {
        if (r.ok) valid.push({ row: r.index, data: r.data as ApplicationImportRow });
        else skipped.push({ row: r.index, reason: r.errors.join("; ") });
      }
      if (valid.length === 0) return fail("No valid rows to import.");

      const companies = await companyIdsByName(ctx);
      const companiesCreated = await ensureCompanies(
        ctx,
        valid.map((v) => v.data.company),
        companies,
      );

      let imported = 0;
      for (let i = 0; i < valid.length; i += CHUNK) {
        const batch = valid
          .slice(i, i + CHUNK)
          .map(({ data: { company, resume_version, ...d } }) => ({
            ...d,
            user_id: ctx.user.id,
            company_id: companies.get(company.trim().toLowerCase())!,
            resume_version_id: resume_version
              ? (resumeIds.get(resume_version.toLowerCase()) ?? null)
              : null,
          }));
        const { error } = await ctx.supabase.from("applications").insert(batch);
        if (error) {
          revalidateApp();
          return fail(
            `${dbError(error, "Import stopped partway.")} ${imported} row(s) were imported before the error.`,
          );
        }
        imported += batch.length;
      }
      revalidateApp();
      return ok<ImportResult>({ imported, companiesCreated, skipped });
    }

    // Companies: skip names that already exist or repeat within the file (case-insensitive).
    const results = validateRows(type, rows, identity);
    const existing = await companyIdsByName(ctx);
    const seen = new Set<string>();
    const toInsert: CompanyImportRow[] = [];
    for (const r of results) {
      if (!r.ok) {
        skipped.push({ row: r.index, reason: r.errors.join("; ") });
        continue;
      }
      const data = r.data as CompanyImportRow;
      const key = data.name.trim().toLowerCase();
      if (existing.has(key))
        skipped.push({ row: r.index, reason: `“${data.name}” already exists` });
      else if (seen.has(key))
        skipped.push({ row: r.index, reason: `Duplicate of an earlier row (“${data.name}”)` });
      else {
        seen.add(key);
        toInsert.push(data);
      }
    }
    let imported = 0;
    for (let i = 0; i < toInsert.length; i += CHUNK) {
      const batch = toInsert.slice(i, i + CHUNK).map((c) => ({ ...c, user_id: ctx.user.id }));
      const { error } = await ctx.supabase.from("companies").insert(batch);
      if (error) {
        revalidateApp();
        return fail(
          `${dbError(error, "Import stopped partway.")} ${imported} row(s) were imported before the error.`,
        );
      }
      imported += batch.length;
    }
    revalidateApp();
    return ok<ImportResult>({ imported, companiesCreated: imported, skipped });
  });
}
