/**
 * analytics_summary on the real migrations (PGlite): funnel counts stages ever
 * reached (from history), rates per resume, the date range, and RLS scoping.
 */
import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import type { AnalyticsSummary } from "@/lib/analytics";
import { actAs, createTestDb, createUser } from "../helpers/pglite";

const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
let db: PGlite;

async function summary(user: string, from: string | null = null, to: string | null = null) {
  await actAs(db, user);
  const res = await db.query<{ s: AnalyticsSummary }>(
    "select analytics_summary($1::date, $2::date) as s",
    [from, to],
  );
  return res.rows[0].s;
}

beforeAll(async () => {
  db = await createTestDb();
  await createUser(db, A, "a@example.com");
  await createUser(db, B, "b@example.com");
  await actAs(db, A);
  const company = (
    await db.query<{ id: string }>(
      "insert into companies (name, domain_industry) values ('Acme', 'Fintech') returning id",
    )
  ).rows[0].id;
  const resume = (
    await db.query<{ id: string }>(
      "insert into resume_versions (name, external_url) values ('R1', 'https://x.example') returning id",
    )
  ).rows[0].id;
  const add = async (status: string, applied: string | null) =>
    (
      await db.query<{ id: string }>(
        "insert into applications (company_id, role_title, status, applied_on, resume_version_id) values ($1, 'r', $2, $3, $4) returning id",
        [company, status, applied, resume],
      )
    ).rows[0].id;

  await add("wishlist", null); // never applied
  await add("applied", "2026-11-02"); // applied, no response
  const rejectedAfterInterview = await add("applied", "2026-11-03");
  await db.query("update applications set status = 'interviewing' where id = $1", [
    rejectedAfterInterview,
  ]);
  await db.query("update applications set status = 'rejected' where id = $1", [
    rejectedAfterInterview,
  ]);
  const offered = await add("applied", "2026-10-01");
  await db.query("update applications set status = 'offer' where id = $1", [offered]);
  await db.query(
    "insert into interview_rounds (application_id, round_type, outcome) values ($1, 'technical', 'failed'), ($2, 'technical', 'passed')",
    [rejectedAfterInterview, offered],
  );
}, 60_000);

describe("analytics_summary", () => {
  it("funnel counts the furthest stage ever reached, not the current status", async () => {
    const s = await summary(A);
    const f = Object.fromEntries(s.funnel.map((x) => [x.stage, x.count]));
    expect(f).toEqual({
      wishlist: 4,
      applied: 3,
      oa_assessment: 2,
      interviewing: 2,
      offer: 1,
      accepted: 0,
    });
  });

  it("computes per-resume and per-round numbers", async () => {
    const s = await summary(A);
    expect(s.by_resume).toHaveLength(1);
    expect(s.by_resume[0]).toMatchObject({
      label: "R1",
      applied: 3,
      responded: 2,
      interviewed: 2,
      offered: 1,
    });
    expect(s.by_industry[0]).toMatchObject({ label: "Fintech", applied: 3 });
    expect(s.rounds).toEqual([{ round_type: "technical", total: 2, passed: 1, failed: 1 }]);
    expect(s.weekly.reduce((n, w) => n + w.count, 0)).toBe(3);
  });

  it("filters by applied date", async () => {
    const s = await summary(A, "2026-11-01", "2026-11-30");
    expect(s.applied).toBe(2);
    expect(s.funnel.find((x) => x.stage === "offer")?.count).toBe(0);
  });

  it("is scoped to the caller", async () => {
    const s = await summary(B);
    expect(s.total).toBe(0);
    expect(s.by_resume).toEqual([]);
  });
});
