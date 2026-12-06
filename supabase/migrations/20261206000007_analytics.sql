-- Analytics aggregates, computed in SQL. SECURITY INVOKER + security_invoker
-- views: RLS limits every number to the caller's own rows.
--
-- The date range applies to each application's applied_date (applied_on, else the
-- first time it left the wishlist, else its creation date). Null bounds = all time.

-- Furthest funnel stage each application ever reached (from history and current status).
-- Stage ranks: 0 wishlist, 1 applied, 2 oa_assessment, 3 interviewing, 4 offer, 5 accepted.
-- Closed statuses (rejected, withdrawn, ghosted) aren't stages; an application rejected after
-- applying still counts as having reached "applied".
create or replace view public.application_stage_reached
with (security_invoker = true) as
select
  a.id as application_id,
  a.user_id,
  max(case s.status
        when 'wishlist' then 0
        when 'applied' then 1
        when 'oa_assessment' then 2
        when 'interviewing' then 3
        when 'offer' then 4
        when 'accepted' then 5
      end) as max_stage
from public.applications a
cross join lateral (
  select a.status
  union all
  select h.to_status from public.application_status_history h where h.application_id = a.id
) s (status)
group by a.id, a.user_id;

create or replace function public.analytics_summary(p_from date default null, p_to date default null)
returns json
language sql
stable
security invoker
set search_path = ''
as $$
  with o as (
    select o.*, coalesce(r.max_stage, 0) as max_stage
    from public.application_outcomes o
    left join public.application_stage_reached r on r.application_id = o.application_id
    where (p_from is null or o.applied_date >= p_from)
      and (p_to is null or o.applied_date <= p_to)
  ),
  funnel as (
    select json_agg(json_build_object('stage', st.stage, 'count', (
      select count(*) from o where o.max_stage >= st.rank
    )) order by st.rank) as j
    from (values (0, 'wishlist'), (1, 'applied'), (2, 'oa_assessment'), (3, 'interviewing'),
                 (4, 'offer'), (5, 'accepted')) as st (rank, stage)
  ),
  weekly as (
    select coalesce(json_agg(json_build_object('week', w.week, 'count', w.n) order by w.week), '[]') as j
    from (
      select date_trunc('week', o.applied_date)::date as week, count(*) as n
      from o where o.was_applied group by 1
    ) w
  ),
  by_resume as (
    select coalesce(json_agg(json_build_object(
      'key', g.resume_version_id, 'label', coalesce(rv.name, 'No resume attached'),
      'applied', g.applied, 'responded', g.responded, 'interviewed', g.interviewed, 'offered', g.offered
    ) order by g.applied desc), '[]') as j
    from (
      select o.resume_version_id,
             count(*) filter (where o.was_applied) as applied,
             count(*) filter (where o.was_applied and o.responded) as responded,
             count(*) filter (where o.was_applied and o.interviewed) as interviewed,
             count(*) filter (where o.was_applied and o.offered) as offered
      from o group by o.resume_version_id
    ) g
    left join public.resume_versions rv on rv.id = g.resume_version_id
    where g.applied > 0
  ),
  dims as (
    select d.dim, coalesce(json_agg(json_build_object(
      'key', d.key, 'label', d.key,
      'applied', d.applied, 'responded', d.responded, 'interviewed', d.interviewed, 'offered', d.offered
    ) order by d.applied desc, d.key), '[]') as j
    from (
      select x.dim, x.key,
             count(*) filter (where x.was_applied) as applied,
             count(*) filter (where x.was_applied and x.responded) as responded,
             count(*) filter (where x.was_applied and x.interviewed) as interviewed,
             count(*) filter (where x.was_applied and x.offered) as offered
      from (
        select 'industry' as dim, coalesce(nullif(trim(o.domain_industry), ''), 'Unspecified') as key, o.* from o
        union all
        select 'source', coalesce(o.job_source::text, 'unspecified'), o.* from o
        union all
        select 'work_mode', coalesce(o.work_mode::text, 'unspecified'), o.* from o
      ) x
      group by x.dim, x.key
      having count(*) filter (where x.was_applied) > 0
    ) d
    group by d.dim
  ),
  rounds as (
    select coalesce(json_agg(json_build_object(
      'round_type', r.round_type, 'total', r.total, 'passed', r.passed, 'failed', r.failed
    ) order by r.total desc), '[]') as j
    from (
      select ir.round_type,
             count(*) as total,
             count(*) filter (where ir.outcome = 'passed') as passed,
             count(*) filter (where ir.outcome = 'failed') as failed
      from public.interview_rounds ir
      join o on o.application_id = ir.application_id
      group by ir.round_type
    ) r
  ),
  timing as (
    select json_build_object(
      'avg_days_to_response', round(avg(greatest(0, o.first_response_at::date - o.applied_date))
                                    filter (where o.was_applied and o.first_response_at is not null), 1),
      'responses_measured', count(*) filter (where o.was_applied and o.first_response_at is not null),
      'avg_days_to_offer', round(avg(greatest(0, o.offer_at::date - o.applied_date))
                                 filter (where o.was_applied and o.offer_at is not null), 1),
      'offers_measured', count(*) filter (where o.was_applied and o.offer_at is not null)
    ) as j
    from o
  )
  select json_build_object(
    'total', (select count(*) from o),
    'applied', (select count(*) from o where o.was_applied),
    'funnel', (select j from funnel),
    'weekly', (select j from weekly),
    'by_resume', (select j from by_resume),
    'by_industry', coalesce((select j from dims where dim = 'industry'), '[]'),
    'by_source', coalesce((select j from dims where dim = 'source'), '[]'),
    'by_work_mode', coalesce((select j from dims where dim = 'work_mode'), '[]'),
    'rounds', (select j from rounds),
    'timing', (select j from timing)
  );
$$;

grant select on public.application_stage_reached to authenticated;
grant execute on function public.analytics_summary(date, date) to authenticated;
