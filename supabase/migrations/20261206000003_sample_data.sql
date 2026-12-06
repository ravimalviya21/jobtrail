-- Demo data for onboarding ("Load sample data") and local seeding.
-- Both functions are SECURITY INVOKER: they run with the caller's RLS, so a user
-- can only ever seed or clear their own rows. Sample rows are flagged is_sample.

create or replace function public.clear_sample_data()
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  delete from public.applications where user_id = uid and is_sample;
  delete from public.contacts where user_id = uid and is_sample;
  -- Keep a sample company if the user has since added their own application to it.
  delete from public.companies c
   where c.user_id = uid and c.is_sample
     and not exists (select 1 from public.applications a where a.company_id = c.id);
  delete from public.resume_versions where user_id = uid and is_sample;
end;
$$;

create or replace function public.load_sample_data()
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  r_backend uuid;
  r_platform uuid;
  spec jsonb;
  step text;
  cid uuid;
  aid uuid;
  prev public.application_status;
  cur public.application_status;
  last_change timestamptz;
  pos int := 0;
  a_razorpay uuid;
  a_freshworks uuid;
  a_postman uuid;
  a_meesho uuid;
  c_priya uuid;
  c_arjun uuid;
  specs jsonb := $json$[
    {"company": "Razorpay", "industry": "Fintech", "size": "mid", "priority": "dream",
     "locations": ["Bengaluru"], "hq": "Bengaluru", "tags": ["payments", "backend"],
     "website": "https://razorpay.com",
     "role": "Senior Backend Engineer", "source": "referral", "mode": "hybrid",
     "location": "Bengaluru", "min": 3500000, "max": 4500000, "resume": "backend",
     "applied": 20, "path": ["wishlist:24", "applied:20", "oa_assessment:15", "interviewing:9"]},
    {"company": "Zerodha", "industry": "Fintech", "size": "mid", "priority": "high",
     "locations": ["Bengaluru"], "hq": "Bengaluru", "tags": ["trading"],
     "website": "https://zerodha.com",
     "role": "SDE II, Platform", "source": "linkedin", "mode": "onsite",
     "location": "Bengaluru", "min": 2800000, "max": 3600000, "resume": "backend",
     "applied": 12, "path": ["applied:12"]},
    {"company": "Freshworks", "industry": "SaaS", "size": "large", "priority": "high",
     "locations": ["Chennai", "Bengaluru"], "hq": "Chennai", "tags": ["crm"],
     "website": "https://www.freshworks.com",
     "role": "Backend Engineer", "source": "recruiter", "mode": "hybrid",
     "location": "Chennai", "min": 3000000, "max": 3800000, "resume": "platform",
     "applied": 40, "path": ["applied:40", "interviewing:31", "offer:5"]},
    {"company": "Postman", "industry": "SaaS", "size": "mid", "priority": "high",
     "locations": ["Bengaluru"], "hq": "San Francisco", "tags": ["devtools", "api"],
     "website": "https://www.postman.com",
     "role": "Platform Engineer", "source": "company_site", "mode": "remote",
     "location": "Remote (India)", "min": null, "max": null, "resume": "platform",
     "applied": 35, "path": ["applied:35", "interviewing:26", "rejected:18"]},
    {"company": "Sarvam AI", "industry": "AI/ML", "size": "startup", "priority": "dream",
     "locations": ["Bengaluru"], "hq": "Bengaluru", "tags": ["llm"],
     "website": "https://www.sarvam.ai",
     "role": "ML Platform Engineer", "source": "wellfound", "mode": "onsite",
     "location": "Bengaluru", "min": null, "max": null, "resume": null,
     "applied": null, "path": ["wishlist:3"]},
    {"company": "Meesho", "industry": "E-commerce", "size": "large", "priority": "medium",
     "locations": ["Bengaluru"], "hq": "Bengaluru", "tags": ["marketplace"],
     "website": "https://www.meesho.com",
     "role": "SDE II", "source": "naukri", "mode": "hybrid",
     "location": "Bengaluru", "min": 2500000, "max": 3200000, "resume": "backend",
     "applied": 8, "path": ["applied:8", "oa_assessment:4"]},
    {"company": "PharmEasy", "industry": "Healthtech", "size": "large", "priority": "low",
     "locations": ["Mumbai"], "hq": "Mumbai", "tags": ["health"],
     "website": "https://pharmeasy.in",
     "role": "Backend Developer", "source": "indeed", "mode": "onsite",
     "location": "Mumbai", "min": 1800000, "max": 2400000, "resume": "backend",
     "applied": 45, "path": ["applied:45", "ghosted:10"]},
    {"company": "Atlassian", "industry": "SaaS", "size": "enterprise", "priority": "dream",
     "locations": ["Bengaluru", "Remote"], "hq": "Sydney", "tags": ["collaboration"],
     "website": "https://www.atlassian.com",
     "role": "Senior Software Engineer", "source": "company_site", "mode": "remote",
     "location": "Remote (India)", "min": 4500000, "max": 6000000, "resume": "platform",
     "applied": 3, "path": ["applied:3"]}
  ]$json$::jsonb;
begin
  if uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  perform public.clear_sample_data();

  insert into public.resume_versions
    (user_id, name, description, tags, external_url, is_default, is_sample, extracted_text)
  values (
    uid, 'Backend v3 – Fintech (sample)', 'Payments-heavy backend resume.', '{backend,fintech}',
    'https://example.com/sample-resume-backend.pdf',
    not exists (select 1 from public.resume_versions where user_id = uid and is_default),
    true,
    'Backend engineer, 5 years. Go, Java, PostgreSQL, Kafka, Redis, AWS. Built a UPI payments ledger handling 2M transactions/day; cut p99 latency 40%. Led migration from monolith to services. Mentored 4 engineers.'
  ) returning id into r_backend;

  insert into public.resume_versions
    (user_id, name, description, tags, external_url, is_sample, extracted_text)
  values (
    uid, 'Platform v1 – SaaS (sample)', 'Infra and developer-platform focus.', '{platform,saas}',
    'https://example.com/sample-resume-platform.pdf', true,
    'Platform engineer. Kubernetes, Terraform, Go, TypeScript, CI/CD, observability (Prometheus, Grafana). Built an internal developer platform used by 200 engineers; reduced deploy time from 40 to 8 minutes.'
  ) returning id into r_platform;

  for spec in select * from jsonb_array_elements(specs) loop
    cid := null;
    insert into public.companies
      (user_id, name, website, domain_industry, size, locations, hq_location, priority, tags, is_sample)
    values (
      uid, spec ->> 'company', spec ->> 'website', spec ->> 'industry',
      (spec ->> 'size')::public.company_size,
      array(select jsonb_array_elements_text(spec -> 'locations')),
      spec ->> 'hq', (spec ->> 'priority')::public.company_priority,
      array(select jsonb_array_elements_text(spec -> 'tags')), true
    )
    on conflict (user_id, lower(name)) do nothing
    returning id into cid;

    if cid is null then
      select id into cid from public.companies
       where user_id = uid and lower(name) = lower(spec ->> 'company');
    end if;

    -- Final status is the last step of the path.
    cur := split_part(spec -> 'path' ->> (jsonb_array_length(spec -> 'path') - 1), ':', 1)::public.application_status;

    insert into public.applications
      (user_id, company_id, role_title, job_url, job_source, location, work_mode,
       salary_min, salary_max, status, applied_on, resume_version_id, position, is_sample,
       job_description)
    values (
      uid, cid, spec ->> 'role', (spec ->> 'website') || '/careers',
      (spec ->> 'source')::public.job_source, spec ->> 'location',
      (spec ->> 'mode')::public.work_mode,
      (spec ->> 'min')::numeric, (spec ->> 'max')::numeric, cur,
      case when spec ->> 'applied' is null then null
           else current_date - (spec ->> 'applied')::int end,
      case spec ->> 'resume' when 'backend' then r_backend when 'platform' then r_platform end,
      pos, true,
      'We are hiring a ' || (spec ->> 'role') || ' to design, build and operate high-scale '
        || 'distributed services. You will own APIs end to end, work with Go or Java, PostgreSQL, '
        || 'Kafka and Kubernetes on AWS, and mentor other engineers. 4+ years of backend '
        || 'experience, strong system design, and production on-call experience required.'
    )
    returning id into aid;
    pos := pos + 1;

    -- Replace the trigger's single history row with a realistic, back-dated path.
    delete from public.application_status_history where application_id = aid;
    prev := null;
    for step in select jsonb_array_elements_text(spec -> 'path') loop
      cur := split_part(step, ':', 1)::public.application_status;
      last_change := now() - make_interval(days => split_part(step, ':', 2)::int);
      insert into public.application_status_history
        (user_id, application_id, from_status, to_status, changed_at)
      values (uid, aid, prev, cur, last_change);
      prev := cur;
    end loop;

    case spec ->> 'company'
      when 'Razorpay' then a_razorpay := aid;
      when 'Freshworks' then a_freshworks := aid;
      when 'Postman' then a_postman := aid;
      when 'Meesho' then a_meesho := aid;
      else null;
    end case;
  end loop;

  -- Interview rounds
  insert into public.interview_rounds
    (user_id, application_id, round_number, round_type, scheduled_at, duration_mins, mode,
     meeting_link, interviewer_names, outcome, feedback)
  values
    (uid, a_razorpay, 1, 'recruiter_screen', now() - interval '9 days', 30, 'phone', null,
     'Neha (Talent)', 'passed', 'Good fit on scope; moved to technical.'),
    (uid, a_razorpay, 2, 'coding', date_trunc('hour', now()) + interval '3 days 11 hours', 60,
     'video', 'https://meet.google.com/sample-razorpay', 'Vikram, Ananya', 'pending', null),
    (uid, a_razorpay, 3, 'system_design', date_trunc('hour', now()) + interval '8 days 15 hours', 60,
     'video', 'https://meet.google.com/sample-razorpay-sd', null, 'pending', null),
    (uid, a_freshworks, 1, 'technical', now() - interval '30 days', 60, 'video', null,
     'Karthik', 'passed', 'Strong on APIs.'),
    (uid, a_freshworks, 2, 'system_design', now() - interval '22 days', 60, 'video', null,
     'Deepa', 'passed', null),
    (uid, a_freshworks, 3, 'hiring_manager', now() - interval '12 days', 45, 'onsite', null,
     'Rahul (EM)', 'passed', null),
    (uid, a_postman, 1, 'technical', now() - interval '25 days', 60, 'video', null,
     null, 'passed', null),
    (uid, a_postman, 2, 'system_design', now() - interval '19 days', 60, 'video', null,
     null, 'failed', 'Needed deeper multi-region trade-offs.'),
    (uid, a_meesho, 1, 'take_home', date_trunc('day', now()) + interval '2 days 18 hours', 120,
     'video', null, null, 'pending', 'HackerRank OA, 2 problems.');

  -- Contacts
  insert into public.contacts (user_id, company_id, name, role, email, linkedin_url, notes, last_contacted_on, is_sample)
  values (
    uid, (select id from public.companies where user_id = uid and lower(name) = 'razorpay'),
    'Priya Sharma', 'referrer', 'priya.sharma@example.com',
    'https://www.linkedin.com/in/sample-priya', 'Ex-colleague; referred me for the backend role.',
    current_date - 21, true
  ) returning id into c_priya;

  insert into public.contacts (user_id, company_id, name, role, email, notes, last_contacted_on, is_sample)
  values (
    uid, (select id from public.companies where user_id = uid and lower(name) = 'freshworks'),
    'Arjun Mehta', 'recruiter', 'arjun.mehta@example.com', 'Reached out on LinkedIn.',
    current_date - 6, true
  ) returning id into c_arjun;

  insert into public.application_contacts (user_id, application_id, contact_id, is_referrer)
  values (uid, a_razorpay, c_priya, true), (uid, a_freshworks, c_arjun, false);

  -- Last activity = latest status change or interview (overrides trigger "now()" bumps).
  update public.applications a
     set last_activity_at = greatest(
       (select max(changed_at) from public.application_status_history h where h.application_id = a.id),
       coalesce((select max(scheduled_at) from public.interview_rounds r
                  where r.application_id = a.id and r.scheduled_at <= now()), '-infinity')
     )
   where a.user_id = uid and a.is_sample;
end;
$$;
