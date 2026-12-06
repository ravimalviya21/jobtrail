-- Per-application outcome flags derived from status history (plus the current
-- status, in case history was edited). Shared by resume stats and analytics.
-- security_invoker = true: the caller's RLS applies to the underlying tables.
--
-- Definitions:
--   was_applied  – left the wishlist (or has an applied_on date)
--   responded    – moved past "applied": OA, interviewing, offer, accepted or rejected
--   interviewed  – reached interviewing (or later)
--   offered      – reached offer or accepted
create or replace view public.application_outcomes
with (security_invoker = true) as
select
  a.id as application_id,
  a.user_id,
  a.company_id,
  a.resume_version_id,
  a.job_source,
  a.work_mode,
  a.status,
  c.domain_industry,
  a.created_at,
  coalesce(a.applied_on, h.first_applied_at::date, a.created_at::date) as applied_date,
  (a.applied_on is not null or a.status <> 'wishlist' or coalesce(h.left_wishlist, false)) as was_applied,
  (a.status in ('oa_assessment', 'interviewing', 'offer', 'accepted', 'rejected')
     or coalesce(h.responded, false)) as responded,
  (a.status in ('interviewing', 'offer', 'accepted') or coalesce(h.interviewed, false)) as interviewed,
  (a.status in ('offer', 'accepted') or coalesce(h.offered, false)) as offered,
  (a.status = 'accepted' or coalesce(h.accepted, false)) as accepted,
  (a.status = 'oa_assessment' or coalesce(h.oa, false)) as had_oa,
  h.first_response_at,
  h.offer_at
from public.applications a
join public.companies c on c.id = a.company_id
left join lateral (
  select
    bool_or(x.to_status <> 'wishlist') as left_wishlist,
    bool_or(x.to_status in ('oa_assessment', 'interviewing', 'offer', 'accepted', 'rejected')) as responded,
    bool_or(x.to_status in ('interviewing', 'offer', 'accepted')) as interviewed,
    bool_or(x.to_status in ('offer', 'accepted')) as offered,
    bool_or(x.to_status = 'accepted') as accepted,
    bool_or(x.to_status = 'oa_assessment') as oa,
    min(x.changed_at) filter (where x.to_status <> 'wishlist') as first_applied_at,
    min(x.changed_at) filter (
      where x.to_status in ('oa_assessment', 'interviewing', 'offer', 'accepted', 'rejected')
    ) as first_response_at,
    min(x.changed_at) filter (where x.to_status in ('offer', 'accepted')) as offer_at
  from public.application_status_history x
  where x.application_id = a.id
) h on true;

-- Usage and outcomes per resume version.
create or replace view public.resume_version_stats
with (security_invoker = true) as
select
  r.id as resume_version_id,
  r.user_id,
  count(o.application_id)::int as applications,
  count(*) filter (where o.was_applied)::int as applied,
  count(*) filter (where o.responded)::int as responses,
  count(*) filter (where o.interviewed)::int as interviews,
  count(*) filter (where o.offered)::int as offers
from public.resume_versions r
left join public.application_outcomes o on o.resume_version_id = r.id
group by r.id, r.user_id;
