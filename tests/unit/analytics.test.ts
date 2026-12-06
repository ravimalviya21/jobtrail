import { describe, expect, it } from "vitest";
import {
  fillWeeks,
  funnelSteps,
  passRate,
  rate,
  resolveRange,
  weekStart,
  withRates,
} from "@/lib/analytics";

describe("analytics helpers", () => {
  it("rate guards against division by zero", () => {
    expect(rate(1, 4)).toBe(0.25);
    expect(rate(0, 0)).toBeNull();
  });

  it("adds response, interview and offer rates", () => {
    const [g] = withRates([
      { key: "a", label: "A", applied: 4, responded: 2, interviewed: 1, offered: 0 },
    ]);
    expect(g.response_rate).toBe(0.5);
    expect(g.interview_rate).toBe(0.25);
    expect(g.offer_rate).toBe(0);
    const [empty] = withRates([
      { key: null, label: "B", applied: 0, responded: 0, interviewed: 0, offered: 0 },
    ]);
    expect(empty.response_rate).toBeNull();
  });

  it("computes funnel shares and step conversion", () => {
    const steps = funnelSteps([
      { stage: "wishlist", count: 10 },
      { stage: "applied", count: 8 },
      { stage: "oa_assessment", count: 4 },
      { stage: "interviewing", count: 0 },
      { stage: "offer", count: 0 },
    ]);
    expect(steps[0]).toMatchObject({ of_total: 1, from_previous: null });
    expect(steps[1]).toMatchObject({ of_total: 0.8, from_previous: 0.8 });
    expect(steps[2]).toMatchObject({ of_total: 0.4, from_previous: 0.5 });
    expect(steps[4].from_previous).toBeNull(); // 0 of 0
  });

  it("finds the Monday of a week", () => {
    expect(weekStart("2026-12-07")).toBe("2026-12-07"); // Monday
    expect(weekStart("2026-12-13")).toBe("2026-12-07"); // Sunday
    expect(weekStart("2026-12-01")).toBe("2026-11-30"); // Tuesday
  });

  it("fills missing weeks with zeros", () => {
    const rows = [
      { week: "2026-11-02", count: 2 },
      { week: "2026-11-23", count: 1 },
    ];
    expect(fillWeeks(rows)).toEqual([
      { week: "2026-11-02", count: 2 },
      { week: "2026-11-09", count: 0 },
      { week: "2026-11-16", count: 0 },
      { week: "2026-11-23", count: 1 },
    ]);
    expect(fillWeeks(rows, "2026-11-20", "2026-12-01").map((r) => r.week)).toEqual([
      "2026-11-16",
      "2026-11-23",
      "2026-11-30",
    ]);
    expect(fillWeeks([])).toEqual([]);
  });

  it("pass rate ignores pending rounds", () => {
    expect(passRate({ passed: 1, failed: 1 })).toBe(0.5);
    expect(passRate({ passed: 0, failed: 0 })).toBeNull();
  });

  it("resolves date ranges", () => {
    expect(resolveRange({}, "2026-12-07")).toEqual({
      preset: "90d",
      from: "2026-09-09",
      to: "2026-12-07",
    });
    expect(resolveRange({ range: "all" }, "2026-12-07")).toEqual({
      preset: "all",
      from: null,
      to: null,
    });
    expect(resolveRange({ range: "30d" }, "2026-12-07").from).toBe("2026-11-08");
    expect(resolveRange({ from: "2026-12-01", to: "2026-11-01" }, "2026-12-07")).toEqual({
      preset: "custom",
      from: "2026-11-01",
      to: "2026-12-01",
    });
    expect(resolveRange({ from: "bad" }, "2026-12-07").preset).toBe("90d");
  });
});
