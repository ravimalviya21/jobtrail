# Decisions and deviations

Choices made where the spec was ambiguous or where the current toolchain differs from it.

## Platform / framework

- **Next.js 16.5: `proxy.ts` instead of `middleware.ts`.** Next 16 renamed the middleware file
  convention to `proxy`. The session-refresh and route-guard logic lives in
  `lib/supabase/middleware.ts` (as the spec's structure suggests) and is called from `proxy.ts`.
- **Cache Components disabled.** `create-next-app` now enables `cacheComponents`. Every JobTrail
  page is per-user and rendered on request, so the previous rendering model (cookies make a route
  dynamic) is simpler and avoids wrapping every session read in `<Suspense>`.
- **`pnpm typecheck` runs `next typegen` first** so the generated route types (`PageProps<"/x">`)
  exist on a fresh clone.
- **Supabase CLI config is `supabase/config.jsonc`.** The current CLI generates JSONC instead of
  `config.toml`.
- **Google OAuth is disabled in the local Supabase config by default** so `supabase start` works
  without Google credentials; the README explains how to enable it locally and in production.
  The **Continue with Google** button only appears when the Supabase project reports the Google
  provider as enabled (its public `/auth/v1/settings`, cached for 5 minutes), so users never see a
  button that fails.
- **Email confirmation is on** (`enable_confirmations: true`), as the spec requires.

## Database

- **Composite ownership foreign keys.** Child rows reference parents with `(parent_id, user_id)`
  so a user can't link their rows to another user's rows, even with a leaked UUID. Optional links
  use `ON DELETE SET NULL (column)` (Postgres 15+) so `user_id` stays intact.
- **`user_id` defaults to `auth.uid()`** for convenience; RLS `with check` still enforces it.
- **Initial status is logged.** The history trigger also writes a row on insert
  (`from_status = null`), so analytics can count the stage an application started in.
- **Interview activity bumps `applications.last_activity_at`** (trigger), so "interviewing with no
  activity" means no status change _and_ no interview logged.
- **`application_contacts.is_referrer`** marks a referral per application, separately from the
  contact-level `referrer` role. The "Referred by X" line on an application uses the per-application
  flag; picking a contact whose role is Referrer pre-ticks it when linking, and the Contacts page's
  "Referrers only" filter matches either.
- **Sample data** is flagged with `is_sample` on companies, applications, resumes and contacts;
  `load_sample_data()` / `clear_sample_data()` are `SECURITY INVOKER` SQL functions shared by
  onboarding and `supabase/seed.sql`.
- **Types without Docker.** Docker wasn't available while building, so `lib/database.types.ts`
  was produced by `scripts/gen-types-offline.mjs` in the exact shape of `supabase gen types`.
  With the local stack running, `pnpm db:types` regenerates it from the live schema.
- **RLS tests run without Docker.** `tests/rls/rls.pglite.test.ts` applies the real migrations to
  PGlite (in-process Postgres) with small stand-ins for Supabase's `auth` and `storage` schemas,
  so RLS is verified on every `pnpm test`. A live-stack variant (including Storage over HTTP)
  runs when Supabase env vars are present.
- **Interview times.** Rounds are stored as `timestamptz`; the form takes `datetime-local` in the
  browser's timezone and sends ISO with an offset. The Interviews page's date-range filter compares
  whole UTC days, a simplification that can shift edge cases by a few hours.
- **Upcoming vs past interviews.** "Upcoming" means outcome `pending` and either unscheduled or
  starting no more than an hour ago; everything else (including pending rounds whose time has
  passed) is "Past", so stale rounds surface for an outcome update.
- **`.ics` export** is generated server-side (`/api/interviews/ics`, optional `?id=`), in UTC, with
  RFC 5545 escaping and line folding. It covers rounds from 30 days ago onward; it's a download, not
  a subscribable feed (that would need a secret token per user).
- **Follow-up rule.** If an application has a `next_followup_on` date, that date alone decides
  (due when it's today or earlier), so "Snooze" works by setting it to a future date. Otherwise it's
  due when the status is `applied` or `interviewing` and `last_activity_at` is older than the
  user's `followup_days`. Closed and accepted applications are never due. "Mark followed up" sets
  `last_activity_at = now()` and clears `next_followup_on`. The rule lives in one SQL function,
  `needs_followup(p_today)`, so a future email job (Supabase cron + Resend) can reuse it.
- **User's "today".** A small client component stores the browser's IANA timezone in a `tz`
  cookie; the server uses it for "today" (follow-ups) and "this week" (Monday to Sunday) on the
  dashboard. Until the cookie exists (the first request), UTC is used, then the page refreshes once.
- **Response rate** on the dashboard = applications that moved past `applied` ÷ applications that
  left the wishlist, both from status history (the `application_outcomes` view).
- **Global search** queries companies (name), applications (role title or company name) and
  contacts (name) with `ilike`, 6–8 results each. A contact result opens the Contacts page filtered
  to that name, since contacts have no detail page.
- **Analytics funnel = furthest stage ever reached.** Each application's highest stage across its
  status history and current status (wishlist < applied < OA < interviewing < offer < accepted)
  counts toward that stage and every stage before it, so an application that skipped OA still
  counts at the OA step, and one rejected after interviews still counts as "interviewing". Closed
  statuses aren't stages.
- **Analytics date range** filters on each application's applied date (`applied_on`, else when it
  first left the wishlist, else when it was created). Default range: last 90 days. All aggregation
  is one `SECURITY INVOKER` RPC, `analytics_summary(p_from, p_to)`, over `security_invoker` views.
- **Rates** (response, interview) are shares of _sent_ applications (left the wishlist). Interview
  pass rate is passed ÷ (passed + failed); pending and cancelled rounds are left out. "Days to first
  response / offer" are measured from the applied date to the first history entry at that stage.
- **Chart colors** use a validated categorical palette (blue, orange; separate light and dark steps)
  via CSS variables. Light-mode orange is under 3:1 contrast against white, so every chart has a
  "Show as table" view and visible value labels.
- **CSV import** supports applications and companies (the two the spec names). Dates accept
  `YYYY-MM-DD` and day-first `DD/MM/YYYY` (common in India; US month-first dates aren't
  supported). Status, source, work mode, size and priority accept the stored value, the UI label,
  or a few synonyms ("OA", "WFH"). Invalid rows are shown in the preview and skipped; the Server
  Action re-validates every row. Importing companies skips names that already exist (no merge).
  Imported applications get a status-history row at import time, so their funnel stage is known
  but backdated stage dates are not.
- **CSV export** streams 1,000-row pages, adds a UTF-8 BOM for Excel, prefixes cells that start
  with `= + - @` with `'` (formula injection), and uses the import field names as headers so an
  export can be re-imported. Export buttons download everything, not just the filtered view.
- **AI match.** `POST /api/ai/match` uses `client.messages.parse` with a Zod structured-output
  format; the parsed result is checked again with a stricter Zod schema (integer score 0–100,
  3–5 suggestions, length limits) before it's saved. Model: `ANTHROPIC_MODEL`, default
  `claude-opus-5-5` (thinking is always on for that model, so no `thinking` parameter is sent;
  `effort: "medium"`). The job description and resume text are untrusted, so they go in tagged
  blocks and the system prompt tells the model to treat them as data. Inputs are capped at
  30,000 characters each.
- **AI rate limit** is 20 runs per rolling 24 hours per user, counted from `ai_match_results`.
  Only saved results count, so failed calls don't use quota. Two simultaneous requests at 19/20
  can both run (a soft limit), which is acceptable for a cost guard.
- **AI prerequisites**: the application needs a job description and the resume version needs text
  (at least 50 characters each); otherwise the route returns 422 with a message saying what to add.
  Without `ANTHROPIC_API_KEY` the route returns 503 and the tab shows "AI matching is not
  configured".

## Companies from a screenshot (added after v1)

- **Flow.** Upload, drop or paste a screenshot. `POST /api/ai/company-screenshot` sends it to
  Claude as an image with a Zod structured-output schema. The result is cleaned and re-validated
  with the normal company schema, and the companies are **added straight away**, as requested. There
  is no review step; the result lists links to each new company so mistakes can be fixed there.
- **What's extracted.** Name, website, LinkedIn URL, industry, size, HQ, locations and a one or two
  sentence description (into notes). Priority defaults to medium, and no tags are added. One
  screenshot can hold up to 20 companies, for lists and search results.
- **Duplicates.** A company whose name matches one you already track (ignoring case) is skipped and
  listed as "already in your list". Existing companies are not updated or merged.
- **Industry labels.** The user's existing industry labels are sent with the image, so Claude
  reuses "Fintech" instead of inventing "Financial Technology".
- **Website guesses.** Claude may fill in a well-known official domain that isn't visible in the
  screenshot, but only when confident.
- **Image handling.** The browser downscales to 2,576 px on the long edge (the vision maximum) and
  re-encodes to WebP or JPEG. The server re-checks size (5 MB or less) and detects the type from the
  file's bytes. The image is never stored. Text in the image is treated as untrusted.
- **Limit.** 30 screenshots per user per rolling 24 hours, counted in a new `ai_usage_events`
  table. The attempt is recorded before the API call, so failed or empty reads also count. The
  table has select and insert policies only (no update or delete) so a user can't erase usage to
  reset the limit; it's removed with the account by cascade.
- **Effort.** `effort: "low"`, since reading a screenshot is simpler than scoring a resume. The
  model comes from the same `ANTHROPIC_MODEL` setting.
- **Hidden without a key**, like the rest of the AI features.

## Settings, onboarding and tests

- **Account deletion** first removes the user's files from the `resumes` bucket using their own
  session (so storage RLS still applies). It then deletes the auth user with the service-role
  client in `lib/supabase/admin.ts`; every table cascades from `auth.users`. The user is signed out
  and sent to `/?deleted=1`. The user must type `DELETE` to confirm.
- **Display name** is saved to `profiles.full_name` and mirrored to the auth user's metadata.
  `followup_days` accepts 1–90.
- **Onboarding checklist** appears on the dashboard until the user has a resume, a company and an
  application. It offers **Load sample data** while there are no applications. Load and clear
  sample data are also on the Settings page.
- **Playwright** runs only on Chromium. It reads the confirmation link from the local Mailpit API,
  so it needs the local Supabase stack. It drags with the mouse; keyboard drag is available in the
  UI but isn't tested end to end.
- **Live RLS test** (`tests/rls/rls.supabase.test.ts`) only runs when `SUPABASE_TEST_*` variables
  are set, so `pnpm test` stays Docker-free. The PGlite RLS tests always run.

## Not done / known limitations

Checked against the spec at the end of Phase 11.

- **Email reminders** are not built, as the spec asks. The README describes the future step
  (Supabase Cron + an Edge Function + Resend, reusing `needs_followup`).
- **`profiles.avatar_url`** is stored (Google sign-in fills it from the OAuth metadata) but is not
  shown. The UI shows initials, and there is no avatar upload.
- **Loading states** use one skeleton (`app/app/loading.tsx`) and one error boundary
  (`app/app/error.tsx`) shared by every `/app/*` page, not a skeleton per page. Empty states are per
  list.
- **Contacts have no detail page.** Editing happens in a dialog, and global search opens the
  filtered Contacts list.
- **CSV export** always exports all of the user's rows for the type, ignoring the page's current
  filters.
- **Interview date-range filter** compares whole UTC days (see above).
- **E2E test users** are left behind in the local database; `pnpm db:reset` clears them.
- **Account deletion is not transactional across Storage and Auth.** If deleting the auth user fails
  after the files were removed, the rows remain but the PDFs are gone. The action reports the error
  and can be retried.
