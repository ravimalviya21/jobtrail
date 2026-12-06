import "server-only";
import type { CsvColumn } from "@/lib/csv/export";
import type { ServerSupabase } from "@/lib/supabase/server";

export const EXPORT_TYPES = ["applications", "companies", "contacts", "interviews"] as const;
export type ExportType = (typeof EXPORT_TYPES)[number];

type Def = {
  /** Fetches one page (inclusive range) of rows, in a stable order. */
  page: (
    supabase: ServerSupabase,
    from: number,
    to: number,
  ) => PromiseLike<{ data: unknown[] | null; error: unknown }>;
  columns: CsvColumn<Record<string, unknown>>[];
};

const col = (header: string, path = header): CsvColumn<Record<string, unknown>> => ({
  header,
  value: (r) =>
    path
      .split(".")
      .reduce<unknown>(
        (v, k) => (v && typeof v === "object" ? (v as Record<string, unknown>)[k] : null),
        r,
      ),
});

/** Column headers use the import field keys, so an export can be re-imported as-is. */
export const EXPORTS: Record<ExportType, Def> = {
  applications: {
    page: (s, from, to) =>
      s
        .from("applications")
        .select(
          `*, company:companies!applications_company_fk ( name ),
           resume:resume_versions!applications_resume_fk ( name )`,
        )
        .order("created_at")
        .order("id")
        .range(from, to),
    columns: [
      col("company", "company.name"),
      col("role_title"),
      col("status"),
      col("applied_on"),
      col("job_url"),
      col("job_source"),
      col("location"),
      col("work_mode"),
      col("salary_min"),
      col("salary_max"),
      col("currency"),
      col("resume_version", "resume.name"),
      col("next_followup_on"),
      col("last_activity_at"),
      col("notes"),
      col("job_description"),
      col("created_at"),
    ],
  },
  companies: {
    page: (s, from, to) =>
      s.from("companies").select("*").order("name").order("id").range(from, to),
    columns: [
      col("name"),
      col("website"),
      col("domain_industry"),
      col("size"),
      col("priority"),
      col("locations"),
      col("hq_location"),
      col("tags"),
      col("linkedin_url"),
      col("notes"),
      col("created_at"),
    ],
  },
  contacts: {
    page: (s, from, to) =>
      s
        .from("contacts")
        .select("*, company:companies!contacts_company_fk ( name )")
        .order("name")
        .order("id")
        .range(from, to),
    columns: [
      col("name"),
      col("company", "company.name"),
      col("role"),
      col("email"),
      col("phone"),
      col("linkedin_url"),
      col("last_contacted_on"),
      col("notes"),
      col("created_at"),
    ],
  },
  interviews: {
    page: (s, from, to) =>
      s
        .from("interview_rounds")
        .select(
          `*, application:applications!interview_rounds_application_fk (
             role_title, company:companies!applications_company_fk ( name ) )`,
        )
        .order("scheduled_at", { nullsFirst: false })
        .order("id")
        .range(from, to),
    columns: [
      col("company", "application.company.name"),
      col("role_title", "application.role_title"),
      col("round_number"),
      col("round_type"),
      col("scheduled_at"),
      col("duration_mins"),
      col("mode"),
      col("meeting_link"),
      col("interviewer_names"),
      col("outcome"),
      col("feedback"),
      col("notes"),
    ],
  },
};
