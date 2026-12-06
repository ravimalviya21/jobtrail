/**
 * CSV import: field definitions, header auto-mapping, value coercion and row
 * validation. Pure and shared: the wizard previews with it in the browser and
 * the Server Action re-validates with it before writing anything.
 */
import { z } from "zod";
import {
  APPLICATION_STATUSES,
  COMPANY_PRIORITIES,
  COMPANY_SIZES,
  COMPANY_SIZE_LABELS,
  CURRENCIES,
  JOB_SOURCES,
  JOB_SOURCE_LABELS,
  PRIORITY_LABELS,
  STATUS_LABELS,
  WORK_MODES,
  WORK_MODE_LABELS,
} from "@/lib/constants";
import {
  optionalNumber,
  optionalText,
  optionalUrl,
  requiredText,
  stringList,
} from "@/lib/validations/common";

export const IMPORT_MAX_ROWS = 2000;
export const IMPORT_TYPES = ["applications", "companies"] as const;
export type ImportType = (typeof IMPORT_TYPES)[number];

export type ImportField = {
  key: string;
  label: string;
  required?: boolean;
  /** Extra header spellings that auto-map to this field (compared normalised). */
  aliases?: string[];
  hint?: string;
};

export const IMPORT_FIELDS: Record<ImportType, ImportField[]> = {
  applications: [
    {
      key: "company",
      label: "Company",
      required: true,
      aliases: ["company name", "employer", "organisation", "organization"],
    },
    {
      key: "role_title",
      label: "Role",
      required: true,
      aliases: ["role", "title", "job title", "position", "designation"],
    },
    {
      key: "status",
      label: "Status",
      aliases: ["stage", "state"],
      hint: "e.g. Applied, Interviewing, Rejected",
    },
    {
      key: "applied_on",
      label: "Applied on",
      aliases: ["applied", "date applied", "applied date", "application date"],
      hint: "YYYY-MM-DD or DD/MM/YYYY",
    },
    {
      key: "job_url",
      label: "Job URL",
      aliases: ["url", "link", "job link", "posting", "job posting"],
    },
    {
      key: "job_source",
      label: "Source",
      aliases: ["source", "job source", "platform", "channel"],
    },
    { key: "location", label: "Location", aliases: ["city", "job location"] },
    { key: "work_mode", label: "Work mode", aliases: ["mode", "remote", "workplace", "work type"] },
    { key: "salary_min", label: "Salary min", aliases: ["min salary", "salary from", "ctc min"] },
    {
      key: "salary_max",
      label: "Salary max",
      aliases: ["max salary", "salary to", "ctc max", "salary"],
    },
    { key: "currency", label: "Currency" },
    {
      key: "resume_version",
      label: "Resume version",
      aliases: ["resume", "cv", "resume name"],
      hint: "Must match an existing version's name",
    },
    {
      key: "next_followup_on",
      label: "Next follow-up",
      aliases: ["follow up", "followup", "follow-up date", "next follow up"],
    },
    { key: "notes", label: "Notes", aliases: ["comments", "remarks"] },
    { key: "job_description", label: "Job description", aliases: ["jd", "description"] },
  ],
  companies: [
    {
      key: "name",
      label: "Name",
      required: true,
      aliases: ["company", "company name", "organisation", "organization"],
    },
    { key: "website", label: "Website", aliases: ["url", "site", "homepage"] },
    {
      key: "domain_industry",
      label: "Industry",
      aliases: ["domain", "industry", "sector", "domain industry"],
    },
    {
      key: "size",
      label: "Size",
      aliases: ["company size", "headcount"],
      hint: "startup, small, mid, large, enterprise",
    },
    { key: "priority", label: "Priority", hint: "low, medium, high, dream" },
    {
      key: "locations",
      label: "Locations",
      aliases: ["location", "offices", "cities"],
      hint: "Separate with ; or ,",
    },
    { key: "hq_location", label: "HQ", aliases: ["hq", "headquarters", "hq location"] },
    { key: "tags", label: "Tags", aliases: ["labels"], hint: "Separate with ; or ," },
    { key: "linkedin_url", label: "LinkedIn", aliases: ["linkedin", "linkedin url"] },
    { key: "notes", label: "Notes", aliases: ["comments", "remarks"] },
  ],
};

export const normalizeHeader = (h: string) =>
  h
    .toLowerCase()
    .replace(/[_\-./]+/g, " ")
    .replace(/[^a-z0-9 ]/g, "")
    .replace(/\s+/g, " ")
    .trim();

/** field key → CSV header, matching key, label and aliases case/punctuation-insensitively. */
export function autoMap(type: ImportType, headers: string[]) {
  const mapping: Record<string, string> = {};
  const used = new Set<string>();
  for (const field of IMPORT_FIELDS[type]) {
    const names = [field.key, field.label, ...(field.aliases ?? [])].map(normalizeHeader);
    const hit = headers.find((h) => !used.has(h) && names.includes(normalizeHeader(h)));
    if (hit) {
      mapping[field.key] = hit;
      used.add(hit);
    }
  }
  return mapping;
}

const norm = (v: string) => v.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Maps a free-text value to an enum value via the value itself, its label, or a synonym. */
function enumMatcher<T extends string>(
  values: readonly T[],
  labels: Record<T, string>,
  synonyms: Record<string, T> = {},
) {
  const table = new Map<string, T>();
  for (const v of values) {
    table.set(norm(v), v);
    table.set(norm(labels[v]), v);
  }
  for (const [k, v] of Object.entries(synonyms)) table.set(norm(k), v);
  return (raw: unknown) => {
    if (typeof raw !== "string" || !raw.trim()) return null;
    return table.get(norm(raw)) ?? raw.trim();
  };
}

const enumField = <T extends string>(
  name: string,
  values: readonly T[],
  labels: Record<T, string>,
  synonyms?: Record<string, T>,
) =>
  z.preprocess(
    enumMatcher(values, labels, synonyms),
    z
      .enum(values as unknown as [T, ...T[]], {
        error: (iss) => `Unknown ${name} “${String(iss.input)}”`,
      })
      .nullable(),
  );

/**
 * Parses YYYY-MM-DD (optionally with a time), YYYY/MM/DD, and DD/MM/YYYY or DD-MM-YYYY
 * (day first, as is common in India). Returns YYYY-MM-DD, the original string if
 * unparseable (so validation reports it), or null when blank.
 */
export function parseDate(raw: unknown): string | null {
  if (raw === null || raw === undefined) return null;
  const s = String(raw).trim();
  if (!s) return null;
  let y: number, m: number, d: number;
  let match = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T ].*)?$/);
  if (match) [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  else if ((match = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/)))
    [d, m, y] = [Number(match[1]), Number(match[2]), Number(match[3])];
  else return s;
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d)
    return s;
  return date.toISOString().slice(0, 10);
}

const dateField = z.preprocess(
  parseDate,
  z.iso.date({ error: (iss) => `Unrecognised date “${String(iss.input)}”` }).nullable(),
);

/** "a; b, c" → ["a","b","c"] (semicolons allowed so lists survive CSV). */
const listField = (maxItems: number, maxLen: number) =>
  z.preprocess(
    (v) => (typeof v === "string" ? v.replace(/;/g, ",") : v),
    stringList(maxItems, maxLen),
  );

export const applicationImportSchema = z
  .object({
    company: requiredText("Company", 200),
    role_title: requiredText("Role", 200),
    status: enumField("status", APPLICATION_STATUSES, STATUS_LABELS, {
      oa: "oa_assessment",
      assessment: "oa_assessment",
      "online assessment": "oa_assessment",
      interview: "interviewing",
      "in progress": "interviewing",
      offered: "offer",
      reject: "rejected",
      declined: "rejected",
      saved: "wishlist",
      bookmarked: "wishlist",
    }).transform((v) => v ?? "wishlist"),
    applied_on: dateField,
    job_url: optionalUrl,
    job_source: enumField("source", JOB_SOURCES, JOB_SOURCE_LABELS, {
      "company website": "company_site",
      careers: "company_site",
      referred: "referral",
      angellist: "wellfound",
    }),
    location: optionalText(120),
    work_mode: enumField("work mode", WORK_MODES, WORK_MODE_LABELS, {
      "in office": "onsite",
      office: "onsite",
      wfh: "remote",
      "work from home": "remote",
    }),
    salary_min: optionalNumber({ min: 0, max: 1e12 }),
    salary_max: optionalNumber({ min: 0, max: 1e12 }),
    currency: z
      .preprocess(
        (v) =>
          typeof v === "string" && v.trim()
            ? v.trim().toUpperCase().replace("₹", "INR").replace("$", "USD")
            : null,
        z
          .enum(CURRENCIES, { error: (iss) => `Unsupported currency “${String(iss.input)}”` })
          .nullable(),
      )
      .transform((v) => v ?? "INR"),
    resume_version: optionalText(200),
    next_followup_on: dateField,
    notes: optionalText(10000),
    job_description: optionalText(50000),
  })
  .superRefine((v, ctx) => {
    if (v.salary_min != null && v.salary_max != null && v.salary_min > v.salary_max) {
      ctx.addIssue({ code: "custom", path: ["salary_max"], message: "Salary max is below min" });
    }
  });

export const companyImportSchema = z.object({
  name: requiredText("Name", 200),
  website: optionalUrl,
  domain_industry: optionalText(100),
  size: enumField("size", COMPANY_SIZES, COMPANY_SIZE_LABELS, {
    "mid size": "mid",
    medium: "mid",
    mnc: "enterprise",
  }),
  priority: enumField("priority", COMPANY_PRIORITIES, PRIORITY_LABELS).transform(
    (v) => v ?? "medium",
  ),
  locations: listField(20, 100),
  hq_location: optionalText(100),
  tags: listField(30, 40),
  linkedin_url: optionalUrl,
  notes: optionalText(10000),
});

export type ApplicationImportRow = z.output<typeof applicationImportSchema>;
export type CompanyImportRow = z.output<typeof companyImportSchema>;

export type RowResult<T> =
  { index: number; ok: true; data: T } | { index: number; ok: false; errors: string[] };

/** Applies a column mapping to raw CSV records and validates each row. */
export function validateRows(
  type: ImportType,
  records: Record<string, string>[],
  mapping: Record<string, string>,
  ctx: { resumeNames?: string[] } = {},
): RowResult<ApplicationImportRow | CompanyImportRow>[] {
  const schema = type === "applications" ? applicationImportSchema : companyImportSchema;
  const resumes = new Set((ctx.resumeNames ?? []).map((n) => n.trim().toLowerCase()));
  return records.map((record, index) => {
    const input: Record<string, string> = {};
    for (const field of IMPORT_FIELDS[type]) {
      const header = mapping[field.key];
      if (header) input[field.key] = record[header] ?? "";
    }
    const parsed = schema.safeParse(input);
    if (!parsed.success) {
      const errors = parsed.error.issues.map((i) => {
        const field = IMPORT_FIELDS[type].find((f) => f.key === i.path[0]);
        if (!field || i.message.toLowerCase().startsWith(field.label.toLowerCase()))
          return i.message;
        return `${field.label}: ${i.message}`;
      });
      return { index, ok: false, errors };
    }
    if (type === "applications" && ctx.resumeNames) {
      const name = (parsed.data as ApplicationImportRow).resume_version;
      if (name && !resumes.has(name.toLowerCase())) {
        return { index, ok: false, errors: [`Resume version: no version named “${name}”`] };
      }
    }
    return { index, ok: true, data: parsed.data };
  });
}

/** Template CSV (header row plus one example row) for a type. */
export function templateCsv(type: ImportType) {
  const fields = IMPORT_FIELDS[type];
  const example: Record<ImportType, Record<string, string>> = {
    applications: {
      company: "Razorpay",
      role_title: "Senior Backend Engineer",
      status: "Applied",
      applied_on: "2026-11-02",
      job_url: "https://razorpay.com/jobs/123",
      job_source: "LinkedIn",
      location: "Bengaluru",
      work_mode: "Hybrid",
      salary_min: "3000000",
      salary_max: "4000000",
      currency: "INR",
      resume_version: "",
      next_followup_on: "",
      notes: "Referred by Priya",
      job_description: "",
    },
    companies: {
      name: "Razorpay",
      website: "https://razorpay.com",
      domain_industry: "Fintech",
      size: "Large",
      priority: "High",
      locations: "Bengaluru; Mumbai",
      hq_location: "Bengaluru",
      tags: "payments; product",
      linkedin_url: "",
      notes: "",
    },
  };
  const esc = (v: string) => (/[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  return (
    [
      fields.map((f) => f.key).join(","),
      fields.map((f) => esc(example[type][f.key] ?? "")).join(","),
    ].join("\r\n") + "\r\n"
  );
}
