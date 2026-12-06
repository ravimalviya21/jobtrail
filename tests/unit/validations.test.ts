import { describe, expect, it } from "vitest";
import { applicationSchema } from "@/lib/validations/application";
import { companySchema } from "@/lib/validations/company";
import { signUpSchema } from "@/lib/validations/auth";
import { optionalUrl, stringList } from "@/lib/validations/common";
import { interviewFormSchema, interviewSchema } from "@/lib/validations/interview";

const UUID = "3f2b8a2e-6b1a-4c55-9a3b-2f6c1d9e8a10";

describe("common field helpers", () => {
  it("normalises URLs and blanks", () => {
    expect(optionalUrl.parse("example.com/jobs")).toBe("https://example.com/jobs");
    expect(optionalUrl.parse("")).toBeNull();
    expect(optionalUrl.safeParse("not a url").success).toBe(false);
    expect(optionalUrl.safeParse("javascript:alert(1)").success).toBe(false);
  });

  it("splits and de-duplicates comma lists", () => {
    expect(stringList().parse(" Bengaluru, remote ,Remote,, ")).toEqual(["Bengaluru", "remote"]);
    expect(stringList().parse(["a", "b"])).toEqual(["a", "b"]);
  });
});

describe("companySchema", () => {
  it("requires a name and applies defaults", () => {
    expect(companySchema.safeParse({ name: "  " }).success).toBe(false);
    const c = companySchema.parse({
      name: "Acme",
      locations: "Pune, Remote",
      size: "",
      website: "",
    });
    expect(c).toMatchObject({
      name: "Acme",
      priority: "medium",
      locations: ["Pune", "Remote"],
      size: null,
      website: null,
    });
  });

  it("is idempotent (client output re-validates on the server)", () => {
    const once = companySchema.parse({ name: "Acme", tags: "a, b", website: "acme.io" });
    expect(companySchema.parse(once)).toEqual(once);
  });
});

describe("applicationSchema", () => {
  const base = { role_title: "Backend Engineer", company_id: UUID };

  it("needs a company id or a new company name", () => {
    expect(applicationSchema.safeParse({ role_title: "x" }).success).toBe(false);
    expect(
      applicationSchema.safeParse({ role_title: "x", new_company_name: "NewCo" }).success,
    ).toBe(true);
  });

  it("parses numeric strings and validates the salary range", () => {
    const ok = applicationSchema.parse({ ...base, salary_min: "1,200,000", salary_max: "1800000" });
    expect(ok.salary_min).toBe(1_200_000);
    const bad = applicationSchema.safeParse({ ...base, salary_min: "20", salary_max: "10" });
    expect(bad.success).toBe(false);
  });

  it("rejects unknown statuses and bad dates", () => {
    expect(applicationSchema.safeParse({ ...base, status: "hired" }).success).toBe(false);
    expect(applicationSchema.safeParse({ ...base, applied_on: "31/12/2026" }).success).toBe(false);
  });

  it("defaults status and currency, and blanks to null", () => {
    const v = applicationSchema.parse({ ...base, resume_version_id: "none", job_source: "" });
    expect(v).toMatchObject({
      status: "wishlist",
      currency: "INR",
      resume_version_id: null,
      job_source: null,
    });
    expect(applicationSchema.parse(v)).toEqual(v);
  });
});

describe("signUpSchema", () => {
  it("requires matching passwords of at least 8 chars", () => {
    const base = {
      fullName: "A",
      email: "A@Example.com",
      password: "longenough",
      confirmPassword: "longenough",
    };
    expect(signUpSchema.parse(base).email).toBe("a@example.com");
    expect(signUpSchema.safeParse({ ...base, confirmPassword: "different" }).success).toBe(false);
    expect(
      signUpSchema.safeParse({ ...base, password: "short", confirmPassword: "short" }).success,
    ).toBe(false);
  });
});

describe("interview schemas", () => {
  const base = { application_id: "6f1d3c1e-8a52-4b7e-9a63-2f9a3c1d4e5f", round_type: "technical" };

  it("form schema accepts datetime-local values; server schema requires an offset", () => {
    expect(
      interviewFormSchema.safeParse({ ...base, scheduled_at: "2026-12-20T15:30" }).success,
    ).toBe(true);
    expect(interviewSchema.safeParse({ ...base, scheduled_at: "2026-12-20T15:30" }).success).toBe(
      false,
    );
    expect(
      interviewSchema.safeParse({ ...base, scheduled_at: "2026-12-20T10:00:00.000Z" }).success,
    ).toBe(true);
  });

  it("defaults round number and outcome, blanks become null", () => {
    const r = interviewSchema.parse({
      ...base,
      round_number: "",
      scheduled_at: "",
      meeting_link: "",
    });
    expect(r.round_number).toBe(1);
    expect(r.outcome).toBe("pending");
    expect(r.scheduled_at).toBeNull();
    expect(r.meeting_link).toBeNull();
  });
});
