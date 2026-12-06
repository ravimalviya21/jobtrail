-- One row per AI call that isn't saved anywhere else (e.g. reading companies from a
-- screenshot), so it can be rate-limited per user. AI matches are counted from
-- ai_match_results instead.
create table public.ai_usage_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('company_screenshot')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index ai_usage_events_user_kind_idx on public.ai_usage_events (user_id, kind, created_at desc);

create trigger set_updated_at before update on public.ai_usage_events
  for each row execute function public.set_updated_at();

-- Users can see and add their own events. There are deliberately no update or
-- delete policies, so a user can't erase their usage to reset the limit
-- (account deletion still removes them through the foreign-key cascade).
alter table public.ai_usage_events enable row level security;

create policy "ai_usage_events_select_own" on public.ai_usage_events
  for select to authenticated using (user_id = (select auth.uid()));
create policy "ai_usage_events_insert_own" on public.ai_usage_events
  for insert to authenticated with check (user_id = (select auth.uid()));
