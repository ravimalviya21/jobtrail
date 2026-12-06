-- Kanban support.

-- Moving out of the wishlist stamps applied_on (if not already set);
-- any status change bumps last_activity_at.
create or replace function public.applications_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.status is distinct from old.status then
    new.last_activity_at = now();
    if old.status = 'wishlist' and new.status <> 'wishlist' and new.applied_on is null then
      new.applied_on = current_date;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists applications_before_write on public.applications;
create trigger applications_before_write
  before update on public.applications
  for each row execute function public.applications_before_write();

-- Drag and drop: set the card's status (if it changed column) and rewrite the
-- order of the destination column in one statement-level transaction.
-- SECURITY INVOKER: RLS limits both updates to the caller's rows.
create or replace function public.move_application(
  p_id uuid,
  p_status public.application_status,
  p_ordered_ids uuid[]
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if not (p_id = any (p_ordered_ids)) then
    raise exception 'p_ordered_ids must contain p_id' using errcode = '22023';
  end if;

  update public.applications
     set status = p_status
   where id = p_id and status is distinct from p_status;

  if not found and not exists (select 1 from public.applications where id = p_id) then
    raise exception 'application not found' using errcode = 'P0002';
  end if;

  update public.applications a
     set position = o.ord - 1
    from unnest(p_ordered_ids) with ordinality as o (id, ord)
   where a.id = o.id
     and a.status = p_status
     and a.position is distinct from (o.ord - 1)::int;
end;
$$;
