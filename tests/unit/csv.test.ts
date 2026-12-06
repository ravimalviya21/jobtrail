import Papa from "papaparse";
import { describe, expect, it } from "vitest";
import { safeCell, toCsv } from "@/lib/csv/export";
import {
  IMPORT_FIELDS,
  autoMap,
  normalizeHeader,
  parseDate,
  templateCsv,
  validateRows,
  type ApplicationImportRow,
  type CompanyImportRow,
} from "@/lib/csv/import";

describe("CSV export", () => {
  it("neutralises formula injection but keeps negative numbers", () => {
    expect(safeCell('=HYPERLINK("x")')).toBe('\'=HYPERLINK("x")');
    expect(safeCell("+91 98765")).toBe("'+91 98765");
    expect(safeCell("@SUM(A1)")).toBe("'@SUM(A1)");
    expect(safeCell("-12.5")).toBe("-12.5");
    expect(safeCell(null)).toBe("");
    expect(safeCell(["a", "b"])).toBe("a; b");
  });

  it("quotes commas, quotes and newlines", () => {
    const csv = toCsv(
      [{ a: 'He said "hi", ok', b: "line1\nline2" }],
      [
        { header: "A", value: (r) => r.a },
        { header: "B", value: (r) => r.b },
      ],
    );
    const parsed = Papa.parse<string[]>(csv).data;
    expect(parsed[0]).toEqual(["A", "B"]);
    expect(parsed[1]).toEqual(['He said "hi", ok', "line1\nline2"]);
  });
});

describe("CSV import mapping", () => {
  it("normalises headers", () => {
    expect(normalizeHeader("  Job_Title ")).toBe("job title");
    expect(normalizeHeader("Applied-On")).toBe("applied on");
  });

  it("auto-maps common header spellings without reusing a column", () => {
    const m = autoMap("applications", [
      "Company Name",
      "Job Title",
      "Stage",
      "Date Applied",
      "Link",
      "Salary",
      "Misc",
    ]);
    expect(m).toMatchObject({
      company: "Company Name",
      role_title: "Job Title",
      status: "Stage",
      applied_on: "Date Applied",
      job_url: "Link",
      salary_max: "Salary",
    });
    expect(Object.values(m)).not.toContain("Misc");
  });

  it("maps the exported header names back (round trip)", () => {
    const headers = IMPORT_FIELDS.companies.map((f) => f.key);
    expect(Object.keys(autoMap("companies", headers)).sort()).toEqual([...headers].sort());
  });
});

describe("CSV import values", () => {
  it("parses ISO and day-first dates and rejects impossible ones", () => {
    expect(parseDate("2026-11-02")).toBe("2026-11-02");
    expect(parseDate("2026/1/5")).toBe("2026-01-05");
    expect(parseDate("2026-11-02T10:00:00Z")).toBe("2026-11-02");
    expect(parseDate("05/11/2026")).toBe("2026-11-05");
    expect(parseDate("31-12-2026")).toBe("2026-12-31");
    expect(parseDate("31/02/2026")).toBe("31/02/2026");
    expect(parseDate("next week")).toBe("next week");
    expect(parseDate("  ")).toBeNull();
  });

  it("validates application rows, coercing labels and synonyms", () => {
    const mapping = autoMap("applications", [
      "company",
      "role",
      "status",
      "applied on",
      "source",
      "work mode",
      "currency",
      "salary min",
      "salary max",
    ]);
    const [good, bad] = validateRows(
      "applications",
      [
        {
          company: "Acme",
          role: "SDE",
          status: "OA",
          "applied on": "02/11/2026",
          source: "linkedin",
          "work mode": "WFH",
          currency: "₹",
          "salary min": "12,00,000",
          "salary max": "",
        },
        {
          company: "",
          role: "SDE",
          status: "Maybe",
          "applied on": "soon",
          source: "",
          "work mode": "",
          currency: "",
          "salary min": "10",
          "salary max": "5",
        },
      ],
      mapping,
    );
    expect(good.ok).toBe(true);
    if (good.ok) {
      const d = good.data as ApplicationImportRow;
      expect(d).toMatchObject({
        status: "oa_assessment",
        applied_on: "2026-11-02",
        job_source: "linkedin",
        work_mode: "remote",
        currency: "INR",
        salary_min: 1200000,
      });
    }
    expect(bad.ok).toBe(false);
    if (!bad.ok) {
      expect(bad.errors.join(" | ")).toMatch(/^Company is required/);
      expect(bad.errors.join(" | ")).toMatch(/Status: Unknown status “Maybe”/);
      expect(bad.errors.join(" | ")).toMatch(/Applied on: Unrecognised date “soon”/);
    }
    const [salary] = validateRows(
      "applications",
      [{ company: "A", role: "B", "salary min": "10", "salary max": "5" }],
      mapping,
    );
    expect(!salary.ok && salary.errors).toEqual(["Salary max is below min"]);
  });

  it("defaults status to wishlist and checks resume names case-insensitively", () => {
    const mapping = { company: "c", role_title: "r", resume_version: "cv" };
    const rows = validateRows(
      "applications",
      [
        { c: "Acme", r: "SDE", cv: "backend V3" },
        { c: "Acme", r: "SDE", cv: "Nope" },
      ],
      mapping,
      { resumeNames: ["Backend v3"] },
    );
    expect(rows[0].ok && (rows[0].data as ApplicationImportRow).status).toBe("wishlist");
    expect(rows[1].ok).toBe(false);
  });

  it("validates company rows with semicolon lists", () => {
    const [row] = validateRows(
      "companies",
      [{ name: "Acme", locations: "Pune; Mumbai, Pune", size: "Mid-size", priority: "" }],
      autoMap("companies", ["name", "locations", "size", "priority"]),
    );
    expect(row.ok).toBe(true);
    if (row.ok) {
      expect(row.data as CompanyImportRow).toMatchObject({
        locations: ["Pune", "Mumbai"],
        size: "mid",
        priority: "medium",
      });
    }
  });

  it("template CSVs parse and validate", () => {
    for (const type of ["applications", "companies"] as const) {
      const parsed = Papa.parse<Record<string, string>>(templateCsv(type), {
        header: true,
        skipEmptyLines: true,
      });
      const rows = validateRows(type, parsed.data, autoMap(type, parsed.meta.fields ?? []));
      expect(rows).toHaveLength(1);
      expect(rows[0].ok).toBe(true);
    }
  });
});
