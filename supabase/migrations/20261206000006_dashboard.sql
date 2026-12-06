-- Dashboard and follow-up reminders. All functions are SECURITY INVOKER, so
-- RLS on the underlying tables limits them to the caller's rows.

-- Applications that need a follow-up "today" (the caller passes its local date).
--   * If next_followup_on is set, it decides: due when next_followup_on <= p_today.
--     (Snoozing sets it to a future date, which hides the row until then.)
--   * Otherwise: status is applied or interviewing and last_activity_at is older
--     than the user's profiles.followup_days.
-- Closed and accepted applications never need a follow-up.
create or replace function public.needs_followup(p_today date default current_date)
returns table (
  id uuid,
  role_title text,
  status public.application_status,
  company_id uuid,
  company_name text,
  last_activity_at timestamptz,
  next_followup_on date,
  reason text,
  days_idle int
)
language sql
stable
security invoker
set search_path = ''
as $$
  with settings as (
    select coalesce(
      (select p.followup_days from public.profiles p where p.id = (select auth.uid())),
      7
    ) as days
  )
  select
    a.id,
    a.role_title,
    a.status,
    a.company_id,
    c.name as company_name,
    a.last_activity_at,
    a.next_followup_on,
    case when a.next_followup_on is not null then 'scheduled' else 'stale' end as reason,
    greatest(0, (p_today - a.last_activity_at::date))::int as days_idle
  from public.applications a
  join public.companies c on c.id = a.company_id
  cross join settings s
  where a.status not in ('rejected', 'withdrawn', 'ghosted', 'accepted')
    and (
      (a.next_followup_on is not null and a.next_followup_on <= p_today)
      or (
        a.next_followup_on is null
        and a.status in ('applied', 'interviewing')
        and a.last_activity_at < (p_today - s.days)::timestamptz
      )
    )
  order by a.next_followup_on asc nulls last, a.last_activity_at asc;
$$;

-- Stat cards. p_week_start / p_week_end bound "this week" in the caller's timezone.
create or replace function public.dashboard_stats(p_week_start timestamptz, p_week_end timestamptz)
returns json
language sql
stable
security invoker
set search_path = ''
as $$
  select json_build_object(
    'total', (select count(*) from public.applications),
    'active', (
      select count(*) from public.applications
      where status not in ('rejected', 'withdrawn', 'ghosted', 'accepted')
    ),
    'interviews_this_week', (
      select count(*) from public.interview_rounds
      where scheduled_at >= p_week_start and scheduled_at < p_week_end and outcome <> 'cancelled'
    ),
    'offers', (select count(*) from public.application_outcomes where offered),
    'applied', (select count(*) from public.application_outcomes where was_applied),
    'responded', (select count(*) from public.application_outcomes where was_applied and responded)
  );
$$;

grant execute on function public.needs_followup(date) to authenticated;
grant execute on function public.dashboard_stats(timestamptz, timestamptz) to authenticated;
