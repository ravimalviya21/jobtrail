/**
 * End-to-end Row Level Security test against a live Supabase stack (local or a
 * disposable project). Two real users sign in through the anon key, exactly like
 * the browser and the server components do, and user B tries to read, change
 * and delete user A's rows and resume files over HTTP.
 *
 * Runs only when these are set (skipped otherwise, so `pnpm test` works offline):
 *   SUPABASE_TEST_URL, SUPABASE_TEST_ANON_KEY, SUPABASE_TEST_SERVICE_ROLE_KEY
 * The service-role key is used only to create and delete the two throwaway users.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";

const url = process.env.SUPABASE_TEST_URL;
const anonKey = process.env.SUPABASE_TEST_ANON_KEY;
const serviceKey = process.env.SUPABASE_TEST_SERVICE_ROLE_KEY;
const enabled = Boolean(url && anonKey && serviceKey);

type Client = SupabaseClient<Database>;
const PASSWORD = "rls-test-password-42";
const pdf = new Blob(["%PDF-1.4\n% rls test\n"], { type: "application/pdf" });

let admin: Client;
let a: Client;
let b: Client;
const userIds: string[] = [];
let aId: string;
let bId: string;
let aCompany: string;
let aApplication: string;
let aContact: string;
let aFile: string;

async function makeUser(label: string) {
  const email = `rls-${label}-${Date.now().toString(36)}@example.com`;
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password: PASSWORD,
    email_confirm: true,
  });
  if (error) throw error;
  userIds.push(data.user.id);
  const client = createClient<Database>(url!, anonKey!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error: signInError } = await client.auth.signInWithPassword({
    email,
    password: PASSWORD,
  });
  if (signInError) throw signInError;
  return { id: data.user.id, client };
}

describe.skipIf(!enabled)("RLS on a live Supabase stack", () => {
  beforeAll(async () => {
    admin = createClient<Database>(url!, serviceKey!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    ({ id: aId, client: a } = await makeUser("a"));
    ({ id: bId, client: b } = await makeUser("b"));

    const company = await a.from("companies").insert({ name: "A's secret co" }).select().single();
    if (company.error) throw company.error;
    aCompany = company.data.id;

    const app = await a
      .from("applications")
      .insert({ company_id: aCompany, role_title: "A's role" })
      .select()
      .single();
    if (app.error) throw app.error;
    aApplication = app.data.id;

    const contact = await a.from("contacts").insert({ name: "A's contact" }).select().single();
    if (contact.error) throw contact.error;
    aContact = contact.data.id;

    aFile = `${aId}/rls-test/resume.pdf`;
    const upload = await a.storage.from("resumes").upload(aFile, pdf);
    if (upload.error) throw upload.error;
  });

  afterAll(async () => {
    if (!admin) return;
    if (aFile) await admin.storage.from("resumes").remove([aFile, `${bId}/rls-test/x.pdf`]);
    for (const id of userIds) await admin.auth.admin.deleteUser(id);
  });

  it("A sees their own rows", async () => {
    const { data } = await a.from("applications").select("id");
    expect(data?.map((r) => r.id)).toEqual([aApplication]);
  });

  it("B cannot read A's rows in any table", async () => {
    for (const table of [
      "companies",
      "applications",
      "application_status_history",
      "contacts",
      "interview_rounds",
      "resume_versions",
      "application_contacts",
      "saved_views",
      "ai_match_results",
      "ai_usage_events",
    ] as const) {
      const { data, error } = await b.from(table).select("*");
      expect(error, table).toBeNull();
      expect(data, table).toEqual([]);
    }
    const { data: profiles } = await b.from("profiles").select("id");
    expect(profiles?.map((p) => p.id)).toEqual([bId]);
  });

  it("B cannot update or delete A's rows", async () => {
    const upd = await b
      .from("applications")
      .update({ role_title: "hacked" })
      .eq("id", aApplication)
      .select();
    expect(upd.data).toEqual([]);
    const del = await b.from("companies").delete().eq("id", aCompany).select();
    expect(del.data).toEqual([]);

    const { data } = await a.from("applications").select("role_title").eq("id", aApplication);
    expect(data?.[0].role_title).toBe("A's role");
    const { count } = await a.from("companies").select("*", { count: "exact", head: true });
    expect(count).toBe(1);
  });

  it("B cannot insert rows owned by A or attach rows to A's rows", async () => {
    const spoof = await b.from("companies").insert({ name: "spoof", user_id: aId });
    expect(spoof.error).not.toBeNull();

    const attach = await b
      .from("applications")
      .insert({ company_id: aCompany, role_title: "piggyback" });
    expect(attach.error).not.toBeNull();

    const link = await b
      .from("application_contacts")
      .insert({ application_id: aApplication, contact_id: aContact });
    expect(link.error).not.toBeNull();
  });

  it("B cannot list, download, overwrite or delete A's resume files", async () => {
    const list = await b.storage.from("resumes").list(aId);
    expect(list.data ?? []).toEqual([]);

    const download = await b.storage.from("resumes").download(aFile);
    expect(download.error).not.toBeNull();

    const signed = await b.storage.from("resumes").createSignedUrl(aFile, 60);
    expect(signed.error).not.toBeNull();

    const overwrite = await b.storage.from("resumes").upload(aFile, pdf, { upsert: true });
    expect(overwrite.error).not.toBeNull();

    await b.storage.from("resumes").remove([aFile]);
    const stillThere = await a.storage.from("resumes").download(aFile);
    expect(stillThere.error).toBeNull();
  });

  it("B cannot upload into A's folder, but can use their own", async () => {
    const intoA = await b.storage.from("resumes").upload(`${aId}/rls-test/evil.pdf`, pdf);
    expect(intoA.error).not.toBeNull();
    const own = await b.storage.from("resumes").upload(`${bId}/rls-test/x.pdf`, pdf);
    expect(own.error).toBeNull();
  });

  it("anonymous requests see nothing", async () => {
    const anon = createClient<Database>(url!, anonKey!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data } = await anon.from("applications").select("id");
    expect(data ?? []).toEqual([]);
    const file = await anon.storage.from("resumes").download(aFile);
    expect(file.error).not.toBeNull();
  });
});
