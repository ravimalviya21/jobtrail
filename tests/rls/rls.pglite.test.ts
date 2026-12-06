/**
 * Row Level Security test that runs the real migrations in-process (PGlite,
 * no Docker). It proves user B cannot read or modify user A's rows, cannot
 * attach their rows to A's rows, and cannot touch A's resume files.
 * A second, end-to-end variant against a live Supabase stack lives in
 * rls.supabase.test.ts.
 */
import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { actAs, actAsSuperuser, createTestDb, createUser } from "../helpers/pglite";

const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

const TABLES = [
  "companies",
  "applications",
  "application_status_history",
  "interview_rounds",
  "resume_versions",
  "contacts",
  "application_contacts",
  "saved_views",
] as const;

let db: PGlite;
let aCompany: string;
let aApplication: string;
let aResume: string;
let aContact: string;

async function count(table: string, where = "true", params: unknown[] = []) {
  const res = await db.query<{ n: number }>(
    `select count(*)::int as n from ${table} where ${where}`,
    params,
  );
  return res.rows[0].n;
}

beforeAll(async () => {
  db = await createTestDb();
  await createUser(db, A, "a@example.com");
  await createUser(db, B, "b@example.com");

  await actAs(db, A);
  await db.query("select load_sample_data()");
  await db.query("insert into saved_views (name, page, params) values ('Mine', 'companies', '{}')");
  aCompany = (await db.query<{ id: string }>("select id from companies limit 1")).rows[0].id;
  aApplication = (await db.query<{ id: string }>("select id from applications limit 1")).rows[0].id;
  aResume = (await db.query<{ id: string }>("select id from resume_versions limit 1")).rows[0].id;
  aContact = (await db.query<{ id: string }>("select id from contacts limit 1")).rows[0].id;

  await actAsSuperuser(db);
  await db.query(
    "insert into storage.objects (bucket_id, name, owner) values ('resumes', $1, $2)",
    [`${A}/${aResume}/resume.pdf`, A],
  );
}, 60_000);

describe("RLS isolation between users", () => {
  it("user A sees their own data", async () => {
    await actAs(db, A);
    for (const t of TABLES) expect(await count(t), t).toBeGreaterThan(0);
    expect(await count("profiles")).toBe(1);
  });

  it("user B cannot read any of user A's rows", async () => {
    await actAs(db, B);
    for (const t of TABLES) expect(await count(t), t).toBe(0);
    expect(await count("profiles", "id = $1", [A])).toBe(0);
  });

  it("user B's updates and deletes on A's rows affect nothing", async () => {
    await actAs(db, B);
    const upd = await db.query("update companies set name = 'hacked' where id = $1", [aCompany]);
    expect(upd.affectedRows).toBe(0);
    const del = await db.query("delete from applications where id = $1", [aApplication]);
    expect(del.affectedRows).toBe(0);
    const prof = await db.query("update profiles set full_name = 'x' where id = $1", [A]);
    expect(prof.affectedRows).toBe(0);

    await actAs(db, A);
    expect(await count("companies", "id = $1 and name <> 'hacked'", [aCompany])).toBe(1);
    expect(await count("applications", "id = $1", [aApplication])).toBe(1);
  });

  it("user B cannot insert rows owned by user A", async () => {
    await actAs(db, B);
    await expect(
      db.query("insert into companies (user_id, name) values ($1, 'Spoof')", [A]),
    ).rejects.toThrow(/row-level security/);
  });

  it("user B cannot attach their rows to user A's rows", async () => {
    await actAs(db, B);
    // Composite (id, user_id) foreign keys reject cross-user references.
    await expect(
      db.query("insert into applications (company_id, role_title) values ($1, 'x')", [aCompany]),
    ).rejects.toThrow(/foreign key/);
    const own = await db.query<{ id: string }>(
      "insert into companies (name) values ('B Co') returning id",
    );
    await expect(
      db.query(
        "insert into applications (company_id, role_title, resume_version_id) values ($1, 'x', $2)",
        [own.rows[0].id, aResume],
      ),
    ).rejects.toThrow(/foreign key/);
    await expect(
      db.query("insert into interview_rounds (application_id) values ($1)", [aApplication]),
    ).rejects.toThrow(/foreign key/);
    await expect(
      db.query("insert into application_contacts (application_id, contact_id) values ($1, $2)", [
        aApplication,
        aContact,
      ]),
    ).rejects.toThrow(/foreign key/);
  });

  it("user B's RPC calls only touch their own data", async () => {
    await actAs(db, B);
    await db.query("select clear_sample_data()");
    await actAs(db, A);
    expect(await count("applications", "is_sample")).toBeGreaterThan(0);
  });

  it("user B cannot read, overwrite or delete user A's resume files", async () => {
    await actAs(db, B);
    expect(await count("storage.objects")).toBe(0);
    const del = await db.query("delete from storage.objects where name like $1", [`${A}/%`]);
    expect(del.affectedRows).toBe(0);
    await expect(
      db.query("insert into storage.objects (bucket_id, name) values ('resumes', $1)", [
        `${A}/${aResume}/evil.pdf`,
      ]),
    ).rejects.toThrow(/row-level security/);
    // B can still use their own folder.
    await db.query("insert into storage.objects (bucket_id, name) values ('resumes', $1)", [
      `${B}/x/mine.pdf`,
    ]);
    expect(await count("storage.objects")).toBe(1);

    await actAs(db, A);
    expect(await count("storage.objects")).toBe(1);
  });

  it("AI usage events are private and can't be erased to reset the limit", async () => {
    await actAs(db, A);
    await db.query("insert into ai_usage_events (kind) values ('company_screenshot')");
    expect(await count("ai_usage_events")).toBe(1);
    // No update/delete grant (or policy): even the owner can't remove or rewrite usage.
    await expect(db.query("delete from ai_usage_events")).rejects.toThrow(/permission denied/);
    await expect(
      db.query("update ai_usage_events set created_at = now() - interval '2 days'"),
    ).rejects.toThrow(/permission denied/);
    await expect(
      db.query("insert into ai_usage_events (kind) values ('something_else')"),
    ).rejects.toThrow();

    await actAs(db, B);
    expect(await count("ai_usage_events")).toBe(0);
    await expect(
      db.query("insert into ai_usage_events (kind, user_id) values ('company_screenshot', $1)", [
        A,
      ]),
    ).rejects.toThrow(/row-level security/);
  });

  it("anonymous requests see nothing", async () => {
    await actAsSuperuser(db);
    await db.query("set role anon");
    // anon has no privileges on app tables at all (the migrations grant only to
    // authenticated/service_role), and storage RLS hides every file.
    for (const t of ["companies", "applications", "profiles", "ai_usage_events"]) {
      await expect(count(t), t).rejects.toThrow(/permission denied/);
    }
    await expect(db.query("select public.load_sample_data()")).rejects.toThrow(/permission denied/);
    expect(await count("storage.objects")).toBe(0);
    await db.query("reset role");
  });
});
