import { Constants, type Enums } from "@/lib/database.types";

export type ApplicationStatus = Enums<"application_status">;
export type JobSource = Enums<"job_source">;
export type WorkMode = Enums<"work_mode">;
export type CompanySize = Enums<"company_size">;
export type CompanyPriority = Enums<"company_priority">;
export type RoundType = Enums<"round_type">;
export type InterviewMode = Enums<"interview_mode">;
export type InterviewOutcome = Enums<"interview_outcome">;
export type ContactRole = Enums<"contact_role">;
export type SavedViewPage = Enums<"saved_view_page">;

export const APPLICATION_STATUSES = Constants.public.Enums.application_status;
export const JOB_SOURCES = Constants.public.Enums.job_source;
export const WORK_MODES = Constants.public.Enums.work_mode;
export const COMPANY_SIZES = Constants.public.Enums.company_size;
export const COMPANY_PRIORITIES = Constants.public.Enums.company_priority;
export const ROUND_TYPES = Constants.public.Enums.round_type;
export const INTERVIEW_MODES = Constants.public.Enums.interview_mode;
export const INTERVIEW_OUTCOMES = Constants.public.Enums.interview_outcome;
export const CONTACT_ROLES = Constants.public.Enums.contact_role;

export const STATUS_LABELS: Record<ApplicationStatus, string> = {
  wishlist: "Wishlist",
  applied: "Applied",
  oa_assessment: "OA / Assessment",
  interviewing: "Interviewing",
  offer: "Offer",
  accepted: "Accepted",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
  ghosted: "Ghosted",
};

/** Columns that are hidden under the "Closed" toggle on the pipeline. */
export const CLOSED_STATUSES: readonly ApplicationStatus[] = ["rejected", "withdrawn", "ghosted"];
export const OPEN_STATUSES: readonly ApplicationStatus[] = APPLICATION_STATUSES.filter(
  (s) => !CLOSED_STATUSES.includes(s),
);
/** "Active" = still in play (not closed and not accepted). */
export const ACTIVE_STATUSES: readonly ApplicationStatus[] = [
  "wishlist",
  "applied",
  "oa_assessment",
  "interviewing",
  "offer",
];

/**
 * Ordering used for "most advanced status". Forward progress ranks highest;
 * closed outcomes rank below any live application.
 */
export const STATUS_RANK: Record<ApplicationStatus, number> = {
  accepted: 9,
  offer: 8,
  interviewing: 7,
  oa_assessment: 6,
  applied: 5,
  wishlist: 4,
  ghosted: 3,
  rejected: 2,
  withdrawn: 1,
};

export const STATUS_STYLES: Record<ApplicationStatus, string> = {
  wishlist: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200",
  applied: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200",
  oa_assessment: "bg-cyan-100 text-cyan-800 dark:bg-cyan-950 dark:text-cyan-200",
  interviewing: "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-200",
  offer: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
  accepted: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
  rejected: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200",
  withdrawn: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  ghosted: "bg-stone-200 text-stone-700 dark:bg-stone-800 dark:text-stone-300",
};

/** Solid accent colour per status (column dots, chart series). */
export const STATUS_COLORS: Record<ApplicationStatus, string> = {
  wishlist: "#94a3b8",
  applied: "#3b82f6",
  oa_assessment: "#06b6d4",
  interviewing: "#8b5cf6",
  offer: "#f59e0b",
  accepted: "#10b981",
  rejected: "#ef4444",
  withdrawn: "#71717a",
  ghosted: "#a8a29e",
};

export const JOB_SOURCE_LABELS: Record<JobSource, string> = {
  linkedin: "LinkedIn",
  company_site: "Company site",
  referral: "Referral",
  naukri: "Naukri",
  indeed: "Indeed",
  wellfound: "Wellfound",
  recruiter: "Recruiter",
  other: "Other",
};

export const WORK_MODE_LABELS: Record<WorkMode, string> = {
  onsite: "On-site",
  hybrid: "Hybrid",
  remote: "Remote",
};

export const COMPANY_SIZE_LABELS: Record<CompanySize, string> = {
  startup: "Startup",
  small: "Small",
  mid: "Mid-size",
  large: "Large",
  enterprise: "Enterprise",
};

export const PRIORITY_LABELS: Record<CompanyPriority, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  dream: "Dream",
};

export const ROUND_TYPE_LABELS: Record<RoundType, string> = {
  recruiter_screen: "Recruiter screen",
  technical: "Technical",
  system_design: "System design",
  coding: "Coding",
  hiring_manager: "Hiring manager",
  behavioral: "Behavioral",
  hr: "HR",
  take_home: "Take-home",
  other: "Other",
};

export const INTERVIEW_MODE_LABELS: Record<InterviewMode, string> = {
  video: "Video",
  phone: "Phone",
  onsite: "On-site",
};

export const OUTCOME_LABELS: Record<InterviewOutcome, string> = {
  pending: "Pending",
  passed: "Passed",
  failed: "Failed",
  cancelled: "Cancelled",
};

export const CONTACT_ROLE_LABELS: Record<ContactRole, string> = {
  recruiter: "Recruiter",
  referrer: "Referrer",
  hiring_manager: "Hiring manager",
  employee: "Employee",
  other: "Other",
};

export const INDUSTRY_SUGGESTIONS = [
  "Fintech",
  "SaaS",
  "AI/ML",
  "E-commerce",
  "Healthtech",
  "Edtech",
  "Gaming",
  "Developer tools",
  "Consulting",
];

export const CURRENCIES = ["INR", "USD", "EUR", "GBP", "SGD", "AED", "CAD", "AUD"] as const;
