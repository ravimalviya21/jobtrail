-- Explicit Data API privileges.
--
-- Older Supabase projects (and the local CLI stack) grant every new table in
-- `public` to anon/authenticated/service_role by default. Newer hosted projects
-- don't, so without these grants the API answers "permission denied" even though
-- RLS is set up. Grants decide which roles may touch a table at all; the RLS
-- policies still decide which rows. `anon` gets nothing: every user-facing
-- table needs a signed-in user.

grant usage on schema public to authenticated, service_role;

-- User-owned tables: full CRUD, row access limited by RLS (user_id = auth.uid()).
grant select, insert, update, delete on table
  public.profiles,
  public.companies,
  public.resume_versions,
  public.applications,
  public.application_status_history,
  public.interview_rounds,
  public.contacts,
  public.application_contacts,
  public.ai_match_results,
  public.saved_views
to authenticated, service_role;

-- Usage log: users can read and add their own events only (no update/delete, so
-- the AI limit can't be reset). The service role needs delete for account cleanup.
grant select, insert on table public.ai_usage_events to authenticated;
grant select, insert, update, delete on table public.ai_usage_events to service_role;

-- security_invoker views: read-only, RLS of the underlying tables applies.
grant select on table
  public.application_outcomes,
  public.resume_version_stats,
  public.application_stage_reached
to authenticated, service_role;

-- RPCs the app calls (all SECURITY INVOKER). Postgres grants EXECUTE on new
-- functions to PUBLIC by default; take that away so only signed-in users (and
-- the service role) can call them.
revoke execute on function
  public.load_sample_data(),
  public.clear_sample_data(),
  public.move_application(uuid, public.application_status, uuid[]),
  public.needs_followup(date),
  public.dashboard_stats(timestamptz, timestamptz),
  public.analytics_summary(date, date)
from public, anon;

grant execute on function
  public.load_sample_data(),
  public.clear_sample_data(),
  public.move_application(uuid, public.application_status, uuid[]),
  public.needs_followup(date),
  public.dashboard_stats(timestamptz, timestamptz),
  public.analytics_summary(date, date)
to authenticated, service_role;

-- Tables added by later migrations must grant their own privileges explicitly.
