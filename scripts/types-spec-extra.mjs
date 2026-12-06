// Views and RPC functions for the offline type generator (see gen-types-offline.mjs).
const E = (n) => `Database["public"]["Enums"]["${n}"]`;

export const views = {
  application_stage_reached: {
    cols: [
      ["application_id", "string"],
      ["max_stage", "number"],
      ["user_id", "string"],
    ],
  },
  application_outcomes: {
    cols: [
      ["application_id", "string"],
      ["user_id", "string"],
      ["company_id", "string"],
      ["resume_version_id", "string"],
      ["job_source", E("job_source")],
      ["work_mode", E("work_mode")],
      ["status", E("application_status")],
      ["domain_industry", "string"],
      ["created_at", "string"],
      ["applied_date", "string"],
      ["was_applied", "boolean"],
      ["responded", "boolean"],
      ["interviewed", "boolean"],
      ["offered", "boolean"],
      ["accepted", "boolean"],
      ["had_oa", "boolean"],
      ["first_response_at", "string"],
      ["offer_at", "string"],
    ],
  },
  resume_version_stats: {
    cols: [
      ["resume_version_id", "string"],
      ["user_id", "string"],
      ["applications", "number"],
      ["applied", "number"],
      ["responses", "number"],
      ["interviews", "number"],
      ["offers", "number"],
    ],
  },
};

export const functions = {
  analytics_summary: {
    args: [
      ["p_from", "string", true],
      ["p_to", "string", true],
    ],
    returns: { type: "Json" },
  },
  clear_sample_data: { args: [], returns: { type: "undefined" } },
  dashboard_stats: {
    args: [
      ["p_week_end", "string"],
      ["p_week_start", "string"],
    ],
    returns: { type: "Json" },
  },
  load_sample_data: { args: [], returns: { type: "undefined" } },
  move_application: {
    args: [
      ["p_id", "string"],
      ["p_ordered_ids", "string[]"],
      ["p_status", E("application_status")],
    ],
    returns: { type: "undefined" },
  },
  needs_followup: {
    args: [["p_today", "string", true]],
    returns: {
      cols: [
        ["company_id", "string"],
        ["company_name", "string"],
        ["days_idle", "number"],
        ["id", "string"],
        ["last_activity_at", "string"],
        ["next_followup_on", "string"],
        ["reason", "string"],
        ["role_title", "string"],
        ["status", E("application_status")],
      ],
    },
  },
};
