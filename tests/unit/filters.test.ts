import { describe, expect, it } from "vitest";
import {
  activeFilterCount,
  EMPTY_FILTERS,
  filtersToRecord,
  filtersToSearchParams,
  parseFilters,
} from "@/lib/filters";
import { pgArray, pgList, sanitizeOrTerm } from "@/lib/queries/postgrest";

describe("filters", () => {
  it("parses repeated params and drops invalid values", () => {
    const f = parseFilters(
      new URLSearchParams(
        "q=  pay &domain=Fintech&domain=SaaS&status=applied&status=bogus&mode=remote&from=2026-01-01&to=nope&resume=none&resume=not-a-uuid",
      ),
    );
    expect(f.q).toBe("pay");
    expect(f.domain).toEqual(["Fintech", "SaaS"]);
    expect(f.status).toEqual(["applied"]);
    expect(f.mode).toEqual(["remote"]);
    expect(f.from).toBe("2026-01-01");
    expect(f.to).toBe("");
    expect(f.resume).toEqual(["none"]);
  });

  it("accepts Next.js searchParams objects", () => {
    const f = parseFilters({ location: ["Bengaluru, India", "Remote"], priority: "dream" });
    expect(f.location).toEqual(["Bengaluru, India", "Remote"]);
    expect(f.priority).toEqual(["dream"]);
  });

  it("round-trips through URL params, keeping unrelated params", () => {
    const f = { ...EMPTY_FILTERS, q: "x", tag: ["a", "b"], size: ["mid" as const] };
    const params = filtersToSearchParams(f, new URLSearchParams("view=cards&tag=old"));
    expect(params.get("view")).toBe("cards");
    expect(params.getAll("tag")).toEqual(["a", "b"]);
    expect(parseFilters(params)).toEqual(f);
  });

  it("serialises to a compact record for saved views", () => {
    expect(filtersToRecord({ ...EMPTY_FILTERS, status: ["offer"], q: "" })).toEqual({
      status: ["offer"],
    });
  });

  it("counts active filters", () => {
    expect(activeFilterCount(EMPTY_FILTERS)).toBe(0);
    expect(
      activeFilterCount({ ...EMPTY_FILTERS, q: "a", domain: ["x", "y"], from: "2026-01-01" }),
    ).toBe(3);
  });
});

describe("postgrest helpers", () => {
  it("quotes list values containing commas and quotes", () => {
    expect(pgList(["Bengaluru, India", 'a"b'])).toBe('("Bengaluru, India","a\\"b")');
    expect(pgArray(["x", "y z"])).toBe('{"x","y z"}');
  });

  it("strips characters that would break an or() expression", () => {
    expect(sanitizeOrTerm("a,b(c)*")).toBe("a b c");
  });
});
