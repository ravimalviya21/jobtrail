-- JobTrail core schema.
-- Every user-owned table carries user_id (FK to auth.users, cascade), created_at, updated_at,
-- and RLS policies restricting all access to user_id = auth.uid().
--
-- Cross-table references use composite foreign keys (child_id, user_id) -> parent(id, user_id)
-- so a row can never point at another user's row, even if a UUID leaks.

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type public.company_size as enum ('startup', 'small', 'mid', 'large', 'enterprise');
create type public.company_priority as enum ('low', 'medium', 'high', 'dream');
create type public.job_source as enum (
  'linkedin', 'company_site', 'referral', 'naukri', 'indeed', 'wellfound', 'recruiter', 'other'
);
create type public.work_mode as enum ('onsite', 'hybrid', 'remote');
create type public.application_status as enum (
  'wishlist', 'applied', 'oa_assessment', 'interviewing', 'offer', 'accepted',
  'rejected', 'withdrawn', 'ghosted'
);
create type public.round_type as enum (
  'recruiter_screen', 'technical', 'system_design', 'coding', 'hiring_manager', 'behavioral',
  'hr', 'take_home', 'other'
);
create type public.interview_mode as enum ('video', 'phone', 'onsite');
create type public.interview_outcome as enum ('pending', 'passed', 'failed', 'cancelled');
create type public.contact_role as enum (
  'recruiter', 'referrer', 'hiring_manager', 'employee', 'other'
);
create type public.saved_view_page as enum ('companies', 'applications', 'pipeline');

-- ---------------------------------------------------------------------------
-- Shared trigger: keep updated_at current
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- profiles (id = auth user id)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text check (char_length(full_name) <= 100),
  avatar_url text,
  followup_days int not null default 7 check (followup_days between 1 and 90),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Create a profile for every new auth user (email or OAuth).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- companies
-- ---------------------------------------------------------------------------
create table public.companies (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 200),
  website text,
  domain_industry text check (char_length(domain_industry) <= 100),
  size public.company_size,
  locations text[] not null default '{}',
  hq_location text,
  priority public.company_priority not null default 'medium',
  tags text[] not null default '{}',
  notes text,
  linkedin_url text,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);
create unique index companies_user_lower_name_key on public.companies (user_id, lower(name));
create index companies_user_id_idx on public.companies (user_id);
create index companies_user_domain_idx on public.companies (user_id, domain_industry);
create index companies_user_priority_idx on public.companies (user_id, priority);
create index companies_locations_idx on public.companies using gin (locations);
create index companies_tags_idx on public.companies using gin (tags);

-- ---------------------------------------------------------------------------
-- resume_versions
-- ---------------------------------------------------------------------------
create table public.resume_versions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  description text,
  tags text[] not null default '{}',
  file_path text,
  file_name text,
  external_url text,
  file_size int check (file_size is null or file_size <= 5242880),
  is_default boolean not null default false,
  extracted_text text,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  constraint resume_versions_file_or_link check (file_path is not null or external_url is not null)
);
create index resume_versions_user_id_idx on public.resume_versions (user_id);
-- At most one default resume per user (the Server Action also clears the old default).
create unique index resume_versions_one_default_idx
  on public.resume_versions (user_id) where is_default;

-- ---------------------------------------------------------------------------
-- applications
-- ---------------------------------------------------------------------------
create table public.applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  company_id uuid not null,
  role_title text not null check (char_length(role_title) between 1 and 200),
  job_url text,
  job_source public.job_source,
  location text,
  work_mode public.work_mode,
  salary_min numeric(14, 2) check (salary_min is null or salary_min >= 0),
  salary_max numeric(14, 2) check (salary_max is null or salary_max >= 0),
  currency text not null default 'INR' check (char_length(currency) = 3),
  job_description text,
  status public.application_status not null default 'wishlist',
  applied_on date,
  last_activity_at timestamptz not null default now(),
  next_followup_on date,
  resume_version_id uuid,
  position int not null default 0,
  notes text,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  constraint applications_salary_range check (
    salary_min is null or salary_max is null or salary_min <= salary_max
  ),
  constraint applications_company_fk foreign key (company_id, user_id)
    references public.companies (id, user_id) on delete cascade,
  constraint applications_resume_fk foreign key (resume_version_id, user_id)
    references public.resume_versions (id, user_id) on delete set null (resume_version_id)
);
create index applications_user_id_idx on public.applications (user_id);
create index applications_company_idx on public.applications (company_id);
create index applications_resume_idx on public.applications (resume_version_id);
create index applications_user_status_idx on public.applications (user_id, status, position);
create index applications_user_applied_on_idx on public.applications (user_id, applied_on);
create index applications_user_work_mode_idx on public.applications (user_id, work_mode);
create index applications_user_followup_idx on public.applications (user_id, next_followup_on);

-- ---------------------------------------------------------------------------
-- application_status_history (written by trigger)
-- ---------------------------------------------------------------------------
create table public.application_status_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  application_id uuid not null,
  from_status public.application_status,
  to_status public.application_status not null,
  changed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint status_history_application_fk foreign key (application_id, user_id)
    references public.applications (id, user_id) on delete cascade
);
create index status_history_user_idx on public.application_status_history (user_id, changed_at desc);
create index status_history_application_idx
  on public.application_status_history (application_id, changed_at);

-- Bump last_activity_at whenever the status changes.
create or replace function public.applications_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.status is distinct from old.status then
    new.last_activity_at = now();
  end if;
  return new;
end;
$$;

-- Record every status change (and the initial status) in the history table.
create or replace function public.applications_log_status()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.application_status_history (user_id, application_id, from_status, to_status)
    values (new.user_id, new.id, null, new.status);
  elsif new.status is distinct from old.status then
    insert into public.application_status_history (user_id, application_id, from_status, to_status)
    values (new.user_id, new.id, old.status, new.status);
  end if;
  return null;
end;
$$;

create trigger applications_before_write
  before update on public.applications
  for each row execute function public.applications_before_write();

create trigger applications_log_status
  after insert or update of status on public.applications
  for each row execute function public.applications_log_status();

-- ---------------------------------------------------------------------------
-- interview_rounds
-- ---------------------------------------------------------------------------
create table public.interview_rounds (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  application_id uuid not null,
  round_number int not null default 1 check (round_number between 1 and 50),
  round_type public.round_type not null default 'other',
  scheduled_at timestamptz,
  duration_mins int check (duration_mins is null or duration_mins between 5 and 1440),
  mode public.interview_mode,
  meeting_link text,
  interviewer_names text,
  outcome public.interview_outcome not null default 'pending',
  feedback text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint interview_rounds_application_fk foreign key (application_id, user_id)
    references public.applications (id, user_id) on delete cascade
);
create index interview_rounds_user_idx on public.interview_rounds (user_id, scheduled_at);
create index interview_rounds_application_idx on public.interview_rounds (application_id);
create index interview_rounds_user_outcome_idx on public.interview_rounds (user_id, outcome, round_type);

-- Logging or updating a round counts as activity on the application.
create or replace function public.interview_rounds_touch_application()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  update public.applications set last_activity_at = now() where id = new.application_id;
  return null;
end;
$$;

create trigger interview_rounds_touch_application
  after insert or update on public.interview_rounds
  for each row execute function public.interview_rounds_touch_application();

-- ---------------------------------------------------------------------------
-- contacts
-- ---------------------------------------------------------------------------
create table public.contacts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  company_id uuid,
  name text not null check (char_length(name) between 1 and 200),
  role public.contact_role not null default 'other',
  email text,
  phone text,
  linkedin_url text,
  notes text,
  last_contacted_on date,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  constraint contacts_company_fk foreign key (company_id, user_id)
    references public.companies (id, user_id) on delete set null (company_id)
);
create index contacts_user_idx on public.contacts (user_id);
create index contacts_company_idx on public.contacts (company_id);
create index contacts_user_role_idx on public.contacts (user_id, role);

-- ---------------------------------------------------------------------------
-- application_contacts (join)
-- ---------------------------------------------------------------------------
create table public.application_contacts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  application_id uuid not null,
  contact_id uuid not null,
  is_referrer boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (application_id, contact_id),
  constraint application_contacts_application_fk foreign key (application_id, user_id)
    references public.applications (id, user_id) on delete cascade,
  constraint application_contacts_contact_fk foreign key (contact_id, user_id)
    references public.contacts (id, user_id) on delete cascade
);
create index application_contacts_user_idx on public.application_contacts (user_id);
create index application_contacts_contact_idx on public.application_contacts (contact_id);

-- ---------------------------------------------------------------------------
-- ai_match_results
-- ---------------------------------------------------------------------------
create table public.ai_match_results (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  application_id uuid not null,
  resume_version_id uuid,
  score int not null check (score between 0 and 100),
  summary text not null,
  matched_skills text[] not null default '{}',
  missing_skills text[] not null default '{}',
  suggestions text[] not null default '{}',
  model text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ai_match_application_fk foreign key (application_id, user_id)
    references public.applications (id, user_id) on delete cascade,
  constraint ai_match_resume_fk foreign key (resume_version_id, user_id)
    references public.resume_versions (id, user_id) on delete set null (resume_version_id)
);
create index ai_match_results_user_created_idx on public.ai_match_results (user_id, created_at desc);
create index ai_match_results_application_idx on public.ai_match_results (application_id, created_at desc);

-- ---------------------------------------------------------------------------
-- saved_views
-- ---------------------------------------------------------------------------
create table public.saved_views (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  page public.saved_view_page not null,
  params jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, page, name)
);
create index saved_views_user_page_idx on public.saved_views (user_id, page);

-- ---------------------------------------------------------------------------
-- updated_at triggers
-- ---------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'profiles', 'companies', 'resume_versions', 'applications', 'application_status_history',
    'interview_rounds', 'contacts', 'application_contacts', 'ai_match_results', 'saved_views'
  ] loop
    execute format(
      'create trigger set_updated_at before update on public.%I
         for each row execute function public.set_updated_at()', t);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;

create policy "profiles_select_own" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "profiles_insert_own" on public.profiles
  for insert to authenticated with check (id = (select auth.uid()));
create policy "profiles_update_own" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "profiles_delete_own" on public.profiles
  for delete to authenticated using (id = (select auth.uid()));

do $$
declare
  t text;
begin
  foreach t in array array[
    'companies', 'resume_versions', 'applications', 'application_status_history',
    'interview_rounds', 'contacts', 'application_contacts', 'ai_match_results', 'saved_views'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy %I on public.%I for select to authenticated
         using (user_id = (select auth.uid()))', t || '_select_own', t);
    execute format(
      'create policy %I on public.%I for insert to authenticated
         with check (user_id = (select auth.uid()))', t || '_insert_own', t);
    execute format(
      'create policy %I on public.%I for update to authenticated
         using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))',
      t || '_update_own', t);
    execute format(
      'create policy %I on public.%I for delete to authenticated
         using (user_id = (select auth.uid()))', t || '_delete_own', t);
  end loop;
end;
$$;
