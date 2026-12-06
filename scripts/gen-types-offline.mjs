// Offline fallback for `supabase gen types` (used when Docker isn't available).
// Emits lib/database.types.ts in the same shape the Supabase CLI generates.
// Prefer `pnpm db:types` against a running local stack; keep this spec in sync
// with supabase/migrations when you can't.
import { writeFileSync } from "node:fs";

const E = (n) => `Database["public"]["Enums"]["${n}"]`;
const enums = {
  application_status: [
    "wishlist",
    "applied",
    "oa_assessment",
    "interviewing",
    "offer",
    "accepted",
    "rejected",
    "withdrawn",
    "ghosted",
  ],
  company_priority: ["low", "medium", "high", "dream"],
  company_size: ["startup", "small", "mid", "large", "enterprise"],
  contact_role: ["recruiter", "referrer", "hiring_manager", "employee", "other"],
  interview_mode: ["video", "phone", "onsite"],
  interview_outcome: ["pending", "passed", "failed", "cancelled"],
  job_source: [
    "linkedin",
    "company_site",
    "referral",
    "naukri",
    "indeed",
    "wellfound",
    "recruiter",
    "other",
  ],
  round_type: [
    "recruiter_screen",
    "technical",
    "system_design",
    "coding",
    "hiring_manager",
    "behavioral",
    "hr",
    "take_home",
    "other",
  ],
  saved_view_page: ["companies", "applications", "pipeline"],
  work_mode: ["onsite", "hybrid", "remote"],
};

// [name, type, nullable, hasDefault]
const std = [
  ["id", "string", false, true],
  ["user_id", "string", false, true],
];
const ts = [
  ["created_at", "string", false, true],
  ["updated_at", "string", false, true],
];
const rel = (name, cols, ref, refCols = ["id", "user_id"]) => ({ name, cols, ref, refCols });

const tables = {
  ai_match_results: {
    cols: [
      ...std,
      ["application_id", "string", false, false],
      ["resume_version_id", "string", true, false],
      ["score", "number", false, false],
      ["summary", "string", false, false],
      ["matched_skills", "string[]", false, true],
      ["missing_skills", "string[]", false, true],
      ["suggestions", "string[]", false, true],
      ["model", "string", false, false],
      ...ts,
    ],
    rels: [
      rel("ai_match_application_fk", ["application_id", "user_id"], "applications"),
      rel("ai_match_resume_fk", ["resume_version_id", "user_id"], "resume_versions"),
    ],
  },
  application_contacts: {
    cols: [
      ...std,
      ["application_id", "string", false, false],
      ["contact_id", "string", false, false],
      ["is_referrer", "boolean", false, true],
      ...ts,
    ],
    rels: [
      rel("application_contacts_application_fk", ["application_id", "user_id"], "applications"),
      rel("application_contacts_contact_fk", ["contact_id", "user_id"], "contacts"),
    ],
  },
  application_status_history: {
    cols: [
      ...std,
      ["application_id", "string", false, false],
      ["from_status", E("application_status"), true, false],
      ["to_status", E("application_status"), false, false],
      ["changed_at", "string", false, true],
      ...ts,
    ],
    rels: [rel("status_history_application_fk", ["application_id", "user_id"], "applications")],
  },
  applications: {
    cols: [
      ...std,
      ["company_id", "string", false, false],
      ["role_title", "string", false, false],
      ["job_url", "string", true, false],
      ["job_source", E("job_source"), true, false],
      ["location", "string", true, false],
      ["work_mode", E("work_mode"), true, false],
      ["salary_min", "number", true, false],
      ["salary_max", "number", true, false],
      ["currency", "string", false, true],
      ["job_description", "string", true, false],
      ["status", E("application_status"), false, true],
      ["applied_on", "string", true, false],
      ["last_activity_at", "string", false, true],
      ["next_followup_on", "string", true, false],
      ["resume_version_id", "string", true, false],
      ["position", "number", false, true],
      ["notes", "string", true, false],
      ["is_sample", "boolean", false, true],
      ...ts,
    ],
    rels: [
      rel("applications_company_fk", ["company_id", "user_id"], "companies"),
      rel("applications_resume_fk", ["resume_version_id", "user_id"], "resume_versions"),
    ],
  },
  companies: {
    cols: [
      ...std,
      ["name", "string", false, false],
      ["website", "string", true, false],
      ["domain_industry", "string", true, false],
      ["size", E("company_size"), true, false],
      ["locations", "string[]", false, true],
      ["hq_location", "string", true, false],
      ["priority", E("company_priority"), false, true],
      ["tags", "string[]", false, true],
      ["notes", "string", true, false],
      ["linkedin_url", "string", true, false],
      ["is_sample", "boolean", false, true],
      ...ts,
    ],
    rels: [],
  },
  contacts: {
    cols: [
      ...std,
      ["company_id", "string", true, false],
      ["name", "string", false, false],
      ["role", E("contact_role"), false, true],
      ["email", "string", true, false],
      ["phone", "string", true, false],
      ["linkedin_url", "string", true, false],
      ["notes", "string", true, false],
      ["last_contacted_on", "string", true, false],
      ["is_sample", "boolean", false, true],
      ...ts,
    ],
    rels: [rel("contacts_company_fk", ["company_id", "user_id"], "companies")],
  },
  interview_rounds: {
    cols: [
      ...std,
      ["application_id", "string", false, false],
      ["round_number", "number", false, true],
      ["round_type", E("round_type"), false, true],
      ["scheduled_at", "string", true, false],
      ["duration_mins", "number", true, false],
      ["mode", E("interview_mode"), true, false],
      ["meeting_link", "string", true, false],
      ["interviewer_names", "string", true, false],
      ["outcome", E("interview_outcome"), false, true],
      ["feedback", "string", true, false],
      ["notes", "string", true, false],
      ...ts,
    ],
    rels: [rel("interview_rounds_application_fk", ["application_id", "user_id"], "applications")],
  },
  profiles: {
    cols: [
      ["id", "string", false, false],
      ["full_name", "string", true, false],
      ["avatar_url", "string", true, false],
      ["followup_days", "number", false, true],
      ...ts,
    ],
    rels: [],
  },
  resume_versions: {
    cols: [
      ...std,
      ["name", "string", false, false],
      ["description", "string", true, false],
      ["tags", "string[]", false, true],
      ["file_path", "string", true, false],
      ["file_name", "string", true, false],
      ["external_url", "string", true, false],
      ["file_size", "number", true, false],
      ["is_default", "boolean", false, true],
      ["extracted_text", "string", true, false],
      ["is_sample", "boolean", false, true],
      ...ts,
    ],
    rels: [],
  },
  ai_usage_events: {
    cols: [...std, ["kind", "string", false, false], ...ts],
    rels: [],
  },
  saved_views: {
    cols: [
      ...std,
      ["name", "string", false, false],
      ["page", E("saved_view_page"), false, false],
      ["params", "Json", false, true],
      ...ts,
    ],
    rels: [],
  },
};

// Views: [name, type] (all columns nullable, as the CLI emits for views)
const views = await import("./types-spec-extra.mjs").catch(() => ({ views: {}, functions: {} }));

const ind = (s, n) =>
  s
    .split("\n")
    .map((l) => (l ? " ".repeat(n) + l : l))
    .join("\n");
function tableBlock(name, t) {
  const row = t.cols.map(([c, ty, nul]) => `${c}: ${ty}${nul ? " | null" : ""}`).join("\n");
  const ins = t.cols
    .map(([c, ty, nul, def]) => `${c}${nul || def ? "?" : ""}: ${ty}${nul ? " | null" : ""}`)
    .join("\n");
  const upd = t.cols.map(([c, ty, nul]) => `${c}?: ${ty}${nul ? " | null" : ""}`).join("\n");
  const rels = t.rels
    .map(
      (r) =>
        `{\n  foreignKeyName: "${r.name}"\n  columns: [${r.cols.map((c) => `"${c}"`).join(", ")}]\n  isOneToOne: false\n  referencedRelation: "${r.ref}"\n  referencedColumns: [${r.refCols.map((c) => `"${c}"`).join(", ")}]\n},`,
    )
    .join("\n");
  return `${name}: {\n  Row: {\n${ind(row, 4)}\n  }\n  Insert: {\n${ind(ins, 4)}\n  }\n  Update: {\n${ind(upd, 4)}\n  }\n  Relationships: [${rels ? "\n" + ind(rels, 4) + "\n  " : ""}]\n}`;
}
function viewBlock(name, v) {
  const row = v.cols.map(([c, ty]) => `${c}: ${ty} | null`).join("\n");
  const rels = (v.rels ?? [])
    .map(
      (r) =>
        `{\n  foreignKeyName: "${r.name}"\n  columns: [${r.cols.map((c) => `"${c}"`).join(", ")}]\n  isOneToOne: false\n  referencedRelation: "${r.ref}"\n  referencedColumns: [${r.refCols.map((c) => `"${c}"`).join(", ")}]\n},`,
    )
    .join("\n");
  return `${name}: {\n  Row: {\n${ind(row, 4)}\n  }\n  Relationships: [${rels ? "\n" + ind(rels, 4) + "\n  " : ""}]\n}`;
}
function fnBlock(name, f) {
  const args = f.args.length
    ? `{\n${ind(f.args.map(([a, ty, opt]) => `${a}${opt ? "?" : ""}: ${ty}`).join("\n"), 2)}\n}`
    : "never";
  const ret = f.returns.cols
    ? `{\n${ind(f.returns.cols.map(([c, ty, nul]) => `${c}: ${ty}${nul ? " | null" : ""}`).join("\n"), 2)}\n}[]`
    : f.returns.type;
  return `${name}: {\n  Args: ${args.replace(/\n/g, "\n  ")}\n  Returns: ${ret.replace(/\n/g, "\n  ")}\n}`;
}

const out = `// Generated by scripts/gen-types-offline.mjs in the shape of \`supabase gen types typescript\`.
// With the local stack running, regenerate from the live schema: \`pnpm db:types\`.
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
${ind(
  Object.entries(tables)
    .map(([n, t]) => tableBlock(n, t))
    .join("\n"),
  6,
)}
    }
    Views: {
${
  Object.keys(views.views).length
    ? ind(
        Object.entries(views.views)
          .map(([n, v]) => viewBlock(n, v))
          .join("\n"),
        6,
      )
    : "      [_ in never]: never"
}
    }
    Functions: {
${ind(
  Object.entries(views.functions)
    .map(([n, f]) => fnBlock(n, f))
    .join("\n"),
  6,
)}
    }
    Enums: {
${ind(
  Object.entries(enums)
    .map(([n, vs]) => `${n}:\n${vs.map((v) => `  | "${v}"`).join("\n")}`)
    .join("\n"),
  6,
)}
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
${Object.entries(enums)
  .map(([n, vs]) => `      ${n}: [${vs.map((v) => `"${v}"`).join(", ")}],`)
  .join("\n")}
    },
  },
} as const
`;
writeFileSync(new URL("../lib/database.types.ts", import.meta.url), out);
console.log("wrote lib/database.types.ts");
