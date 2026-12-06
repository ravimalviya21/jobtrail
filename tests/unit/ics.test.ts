import { describe, expect, it } from "vitest";
import { buildIcs, icsDate, icsEscape, icsFold } from "@/lib/ics";

describe("ics", () => {
  it("formats UTC timestamps", () => {
    expect(icsDate(new Date("2026-12-10T04:30:00.000Z"))).toBe("20261210T043000Z");
  });

  it("escapes text values", () => {
    expect(icsEscape("a,b;c\\d\nline")).toBe("a\\,b\;c\\\\d\\nline");
  });

  it("folds long lines at 75 octets, counting multibyte chars", () => {
    const folded = icsFold("SUMMARY:" + "é".repeat(60));
    for (const part of folded.split("\r\n")) {
      expect(new TextEncoder().encode(part).length).toBeLessThanOrEqual(75);
    }
    expect(
      folded
        .split("\r\n")
        .slice(1)
        .every((p) => p.startsWith(" ")),
    ).toBe(true);
    expect(folded.replace(/\r\n /g, "")).toBe("SUMMARY:" + "é".repeat(60));
  });

  it("builds a calendar with CRLF line endings and computed end time", () => {
    const ics = buildIcs(
      [
        {
          uid: "abc",
          start: new Date("2026-12-10T04:30:00Z"),
          durationMins: 45,
          summary: "Razorpay, Technical round 2",
          url: "https://meet.example.com/x",
        },
      ],
      { now: new Date("2026-12-01T00:00:00Z") },
    );
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics).toContain("DTSTART:20261210T043000Z");
    expect(ics).toContain("DTEND:20261210T051500Z");
    expect(ics).toContain("SUMMARY:Razorpay\\, Technical round 2");
    expect(ics).toContain("UID:abc@jobtrail");
    expect(ics.split("\r\n").every((l) => !l.includes("\n"))).toBe(true);
  });

  it("defaults to a 60 minute event", () => {
    const ics = buildIcs([{ uid: "x", start: new Date("2026-12-10T10:00:00Z"), summary: "s" }]);
    expect(ics).toContain("DTEND:20261210T110000Z");
  });
});
