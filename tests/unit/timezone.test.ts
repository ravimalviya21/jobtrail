import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));

const { isValidTimeZone, zonedMidnight } = await import("@/lib/timezone");

describe("timezone helpers", () => {
  it("validates IANA names", () => {
    expect(isValidTimeZone("Asia/Kolkata")).toBe(true);
    expect(isValidTimeZone("Not/AZone")).toBe(false);
    expect(isValidTimeZone(undefined)).toBe(false);
  });

  it("finds local midnight as a UTC instant", () => {
    expect(zonedMidnight("2026-12-07", "Asia/Kolkata").toISOString()).toBe(
      "2026-12-06T18:30:00.000Z",
    );
    expect(zonedMidnight("2026-12-07", "UTC").toISOString()).toBe("2026-12-07T00:00:00.000Z");
    expect(zonedMidnight("2026-07-01", "America/New_York").toISOString()).toBe(
      "2026-07-01T04:00:00.000Z",
    );
    expect(zonedMidnight("2026-12-01", "America/New_York").toISOString()).toBe(
      "2026-12-01T05:00:00.000Z",
    );
  });

  it("handles a DST change day", () => {
    // US DST starts 2026-03-08 at 02:00 local; midnight is still EST (-5).
    expect(zonedMidnight("2026-03-08", "America/New_York").toISOString()).toBe(
      "2026-03-08T05:00:00.000Z",
    );
  });
});
