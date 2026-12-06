/**
 * Follow-up and dashboard SQL functions on the real migrations (PGlite):
 * the follow-up rules, snoozing, the per-user threshold and RLS scoping.
 */
import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { actAs, actAsSuperuser, createTestDb, createUser } from "../helpers/pglite";

const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const TODAY = "2026-12-07";

let db: PGlite;
const ids: Record<string, string> = {};

async function addApp(
  key: string,
  status: string,
  idleDays: number,
  followup: string | null = null,
) {
  await actAsSuperuser(db);
  const res = await db.query<{ id: string }>(
    `insert into applications (user_id, company_id, role_title, status, last_activity_at, next_followup_on)
     values ($1, $2, $3, $4, ($5::date - $6::int)::timestamptz, $7) returning id`,
    [A, ids.company, key, status, TODAY, idleDays, followup],
  );
  ids[key] = res.rows[0].id;
}

async function due(user: string, today = TODAY) {
  await actAs(db, user);
  const res = await db.query<{ role_title: string; reason: string }>(
    "select role_title, reason from needs_followup($1::date) order by role_title",
    [today],
  );
  return res.rows;
}

beforeAll(async () => {
  db = await createTestDb();
  await createUser(db, A, "a@example.com");
  await createUser(db, B, "b@example.com");
  await actAs(db, A);
  ids.company = (
    await db.query<{ id: string }>("insert into companies (name) values ('Acme') returning id")
  ).rows[0].id;

  // last_activity_at is written by the insert; the before-update trigger only touches it on status change.
  await addApp("applied-stale", "applied", 10);
  await addApp("applied-fresh", "applied", 3);
  await addApp("interviewing-stale", "interviewing", 8);
  await addApp("offer-stale", "offer", 30);
  await addApp("wishlist-stale", "wishlist", 30);
  await addApp("rejected-scheduled", "rejected", 30, "2026-12-01");
  await addApp("wishlist-scheduled", "wishlist", 0, "2026-12-07");
  await addApp("applied-snoozed", "applied", 30, "2026-12-10");
}, 60_000);

describe("needs_followup", () => {
  it("applies the staleness rule, scheduled dates and snoozes", async () => {
    expect(await due(A)).toEqual([
      { role_title: "applied-stale", reason: "stale" },
      { role_title: "interviewing-stale", reason: "stale" },
      { role_title: "wishlist-scheduled", reason: "scheduled" },
    ]);
  });

  it("brings snoozed rows back when the date arrives", async () => {
    const rows = await due(A, "2026-12-10");
    expect(rows.map((r) => r.role_title)).toContain("applied-snoozed");
  });

  it("uses the user's followup_days", async () => {
    await actAs(db, A);
    await db.query("update profiles set followup_days = 2 where id = $1", [A]);
    expect((await due(A)).map((r) => r.role_title)).toContain("applied-fresh");
    await db.query("update profiles set followup_days = 7 where id = $1", [A]);
  });

  it("is scoped to the caller by RLS", async () => {
    expect(await due(B)).toEqual([]);
  });
});

describe("dashboard_stats", () => {
  it("counts only the caller's rows", async () => {
    await actAs(db, A);
    const a = (
      await db.query<{ s: { total: number; active: number } }>(
        "select dashboard_stats(now() - interval '7 days', now()) as s",
      )
    ).rows[0].s;
    expect(a.total).toBe(8);
    expect(a.active).toBe(7); // all but the rejected one (offer still counts as active)
    await actAs(db, B);
    const b = (
      await db.query<{ s: { total: number } }>(
        "select dashboard_stats(now() - interval '7 days', now()) as s",
      )
    ).rows[0].s;
    expect(b.total).toBe(0);
  });
});
