import { z } from "zod";
import { APPLICATION_STATUSES, CURRENCIES, JOB_SOURCES, WORK_MODES } from "@/lib/constants";
import {
  optionalDate,
  optionalEnum,
  optionalNumber,
  optionalText,
  optionalUrl,
  optionalUuid,
  requiredText,
  uuid,
} from "@/lib/validations/common";

/**
 * Either pick an existing company (company_id) or type a new name
 * (new_company_name); the action creates or reuses it case-insensitively.
 */
export const applicationSchema = z
  .object({
    company_id: optionalUuid,
    new_company_name: optionalText(200),
    role_title: requiredText("Role", 200),
    job_url: optionalUrl,
    job_source: optionalEnum(JOB_SOURCES),
    location: optionalText(120),
    work_mode: optionalEnum(WORK_MODES),
    salary_min: optionalNumber({ min: 0, max: 1e12 }),
    salary_max: optionalNumber({ min: 0, max: 1e12 }),
    currency: z.enum(CURRENCIES).default("INR"),
    job_description: optionalText(50000),
    status: z.enum(APPLICATION_STATUSES).default("wishlist"),
    applied_on: optionalDate,
    next_followup_on: optionalDate,
    resume_version_id: optionalUuid,
    notes: optionalText(10000),
  })
  .superRefine((v, ctx) => {
    if (!v.company_id && !v.new_company_name) {
      ctx.addIssue({ code: "custom", path: ["company_id"], message: "Choose or create a company" });
    }
    if (v.salary_min != null && v.salary_max != null && v.salary_min > v.salary_max) {
      ctx.addIssue({ code: "custom", path: ["salary_max"], message: "Max must be ≥ min" });
    }
  });

export const updateApplicationSchema = z.intersection(applicationSchema, z.object({ id: uuid }));

export const bulkStatusSchema = z.object({
  ids: z.array(uuid).min(1).max(500),
  status: z.enum(APPLICATION_STATUSES),
});

export type ApplicationInput = z.output<typeof applicationSchema>;
