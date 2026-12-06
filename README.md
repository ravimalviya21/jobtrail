# JobTrail

A multi-user job-application tracker. You can:

- track companies, applications, interview rounds, resume versions and contacts;
- move applications along a drag-and-drop pipeline;
- get reminders when an application needs a follow-up;
- see analytics on what's working;
- import and export CSV;
- optionally ask Claude how well a resume version matches a job description.

Built with Next.js (App Router, TypeScript), Supabase (Auth, Postgres with Row Level Security,
Storage), Tailwind and shadcn/ui, dnd-kit, Recharts, TanStack Table, Papa Parse, and the Anthropic
SDK.

Choices made where the spec was open, and anything not done, are listed in
[DECISIONS.md](DECISIONS.md).

---

## Run it locally

### Prerequisites

- **Node.js 20.9 or newer** (tested with Node 26).
- **pnpm**. Run `corepack enable` and the version pinned in `package.json` is used.
- **Docker** (Docker Desktop, OrbStack or similar), which the local Supabase stack runs in.

The Supabase CLI is a dev dependency, so you don't need to install it globally.

### Steps

```bash
git clone <this repo> jobtrail && cd jobtrail
pnpm install

# 1. Start Supabase: Postgres, Auth, Storage, Studio, and Mailpit for emails.
#    The first start applies every migration in supabase/migrations and runs supabase/seed.sql.
pnpm db:start

# 2. Create your env file and fill it from the CLI output.
cp .env.example .env.local
pnpm exec supabase status -o env
```

Copy three values from the `supabase status` output into `.env.local`:

| `.env.local`                    | from `supabase status`                           |
| ------------------------------- | ------------------------------------------------ |
| `NEXT_PUBLIC_SUPABASE_URL`      | `API_URL` (`http://127.0.0.1:54321`)             |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `ANON_KEY` (the `PUBLISHABLE_KEY` also works)    |
| `SUPABASE_SERVICE_ROLE_KEY`     | `SERVICE_ROLE_KEY` (the `SECRET_KEY` also works) |

Leave `NEXT_PUBLIC_SITE_URL=http://localhost:3000`. If you run the app on another port, set it to
that port.

```bash
# 3. Run the app.
pnpm dev
```

Open http://localhost:3000. Then either:

- **Log in as the seeded demo user**: `demo@jobtrail.local` / `password123`. This account already
  has the sample data (8 companies and applications, interviews, two resumes and contacts).
- **Sign up for a new account.** The confirmation email goes to Mailpit at
  http://127.0.0.1:54324 rather than to a real inbox, and so do password-reset emails. A new account
  starts empty and shows a "Get started" checklist with a **Load sample data** button.

Other local URLs:

- Supabase Studio: http://127.0.0.1:54323
- Postgres: `postgresql://postgres:postgres@127.0.0.1:54322/postgres`

### Useful commands

| Command                                   | What it does                                             |
| ----------------------------------------- | -------------------------------------------------------- |
| `pnpm dev`                                | Start the dev server                                     |
| `pnpm typecheck`                          | Generate route types, then run `tsc --noEmit`            |
| `pnpm lint` / `pnpm format`               | ESLint / Prettier                                        |
| `pnpm test`                               | Unit tests and RLS tests (Vitest). No Docker needed      |
| `pnpm test:e2e`                           | Playwright smoke test. Needs the local stack and Mailpit |
| `pnpm db:reset`                           | Drop the local DB, re-run migrations and the seed        |
| `pnpm db:types`                           | Regenerate `lib/database.types.ts` from the local schema |
| `pnpm exec supabase migration new <name>` | Create a new migration file                              |
| `pnpm db:stop`                            | Stop the local stack                                     |

After you change the schema, add a migration, run `pnpm exec supabase migration up` (or
`pnpm db:reset`), then run `pnpm db:types`.

---

## Optional features

### Google sign-in

Google sign-in is turned off in the local config so that `supabase start` works without Google
credentials. To turn it on locally:

1. Open the [Google Cloud console](https://console.cloud.google.com/apis/credentials) and create an
   **OAuth client ID** of type _Web application_.
   - Authorized JavaScript origin: `http://localhost:3000`
   - Authorized redirect URI: `http://127.0.0.1:54321/auth/v1/callback`
2. In `supabase/config.jsonc`, set `auth.external.google.enabled` to `true`.
3. Make the client ID and secret available to the Supabase CLI. Either export them in your shell or
   put them in `supabase/.env`, which is git-ignored:
   ```bash
   SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID=...
   SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET=...
   ```
4. Restart the stack: `pnpm db:stop && pnpm db:start`.

The **Continue with Google** button on the login and signup pages appears automatically once
Supabase reports Google as enabled (within about 5 minutes). Until then, only email sign-in shows.

For production, see [Google OAuth in production](#google-oauth-in-production).

### AI features: resume match and companies from a screenshot

Set `ANTHROPIC_API_KEY` in `.env.local` and restart `pnpm dev`. You can create a key in the
[Claude Console](https://platform.claude.com/). The same key turns on both features.

- **Model.** The default is `claude-opus-5-5`. To use a different Claude model, set
  `ANTHROPIC_MODEL`.
- **Resume match.** An **AI match** tab on each application. It needs a job description on the
  application and a resume version that has text. Text is extracted from an uploaded PDF, or you can
  paste it. Each user gets 20 runs per rolling 24 hours.
- **Companies from a screenshot.** Click **From screenshot** on the Companies page, or choose
  **+ Add → Companies from screenshot**. Upload, drop or paste (⌘V / Ctrl+V) a screenshot of a
  company page, a LinkedIn profile, a job post or a list of companies.
  - Claude reads the companies in it and adds them to your list: name, website, industry, size,
    locations and a short description.
  - Companies you already track (same name, ignoring case) are skipped.
  - The screenshot is downscaled in the browser, sent once, and not stored.
  - Each user gets 30 screenshots per rolling 24 hours.
- **Without a key.** Resume match shows as "not configured", the screenshot option is hidden, and
  nothing else breaks.

The key stays on the server. The browser only calls `/api/ai/match` and
`/api/ai/company-screenshot`.

### Email reminders (future step)

Reminders are in-app only: the bell in the top bar and **Needs follow-up** on the dashboard. The
pieces for an email digest already exist:

- The rule lives in one SQL function, `public.needs_followup(p_today date)`.
- Each user's threshold is `profiles.followup_days`.

A daily job could work like this:

1. Schedule an Edge Function every morning with **Supabase Cron** (`pg_cron`).
2. The function uses the service-role key to list users. For each user it runs the same query as
   `needs_followup`, using that user's id, today's date and their `followup_days`.
3. It sends one digest email per user who has items, through [Resend](https://resend.com) or any
   SMTP provider.
4. Add an `email_reminders boolean` column to `profiles`, with a switch on the Settings page, so
   users can opt out.

---

## Tests

```bash
pnpm test        # Vitest: schemas, CSV, analytics helpers, timezone, AI route logic, RLS
pnpm test:e2e    # Playwright: sign up → resume → application → drag to Interviewing → dashboard
```

- **Unit tests** (`tests/unit`) need nothing running. The AI tests use a fake client, so they
  never call the API.
- **RLS tests** run at two levels:
  - `tests/rls/*.pglite.test.ts` runs every migration inside an in-process Postgres (PGlite). It
    checks that user B cannot read, change or link to user A's rows or files. It also checks that
    the analytics and follow-up SQL only ever see the caller's data. These run on every
    `pnpm test` with no Docker.
  - `tests/rls/rls.supabase.test.ts` does the same against a **live** stack over HTTP, including
    Storage: two real users sign in with the anon key. It is skipped unless you set the variables
    below. Point them at the local stack or a throwaway project, never production. The test creates
    and deletes two users.
    ```bash
    SUPABASE_TEST_URL=http://127.0.0.1:54321 \
    SUPABASE_TEST_ANON_KEY=<ANON_KEY> \
    SUPABASE_TEST_SERVICE_ROLE_KEY=<SERVICE_ROLE_KEY> \
    pnpm vitest run tests/rls/rls.supabase.test.ts
    ```
- **E2E test** (`tests/e2e/smoke.spec.ts`):
  - **What it needs.** The local Supabase stack, since it reads the confirmation email from
    Mailpit, plus Chromium. Install Chromium once with `pnpm exec playwright install chromium`.
  - **Dev server.** The test starts `pnpm dev` itself, or reuses one that is already running.
  - **Port.** It uses port 3000 by default. If 3000 is taken, use another port and make
    `NEXT_PUBLIC_SITE_URL` in `.env.local` match it, for example
    `E2E_PORT=3123 pnpm test:e2e`.
  - **Data.** Each run signs up a new `e2e-…@example.com` user, and that user is left behind. Run
    `pnpm db:reset` to clean them up.

---

## Deploy

### 1. Supabase project

1. Create a project at [supabase.com](https://supabase.com/dashboard).
2. Link this repo and push the schema. The migrations create every table, the RLS policies, the
   SQL functions and the private `resumes` storage bucket.
   ```bash
   pnpm exec supabase login
   pnpm exec supabase link --project-ref <your-project-ref>
   pnpm exec supabase db push
   ```
   Don't run `seed.sql` in production. It creates the demo user.
3. Configure **Authentication → URL Configuration**:
   - **Site URL**: `https://your-domain`
   - **Redirect URLs**: `https://your-domain/auth/callback` and `https://your-domain/auth/confirm`.
     For Vercel preview deployments, also add `https://*-your-team.vercel.app/**`.
4. Keep **Authentication → Sign In / Providers → Email → Confirm email** turned on.
5. Set up email delivery. Supabase's built-in email has a low rate limit, so add a custom SMTP
   provider for real traffic (**Authentication → Emails → SMTP Settings**).

### Google OAuth in production

1. Add a second redirect URI to your Google OAuth client:
   `https://<project-ref>.supabase.co/auth/v1/callback`
2. Add your domain as an authorized JavaScript origin.
3. In the dashboard, open **Authentication → Sign In / Providers → Google**, turn it on, and paste
   the client ID and secret.

### 2. App (for example Vercel)

Import the repo and set these environment variables:

| Variable                        | Value                                                |
| ------------------------------- | ---------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`      | `https://<project-ref>.supabase.co`                  |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Project's anon / publishable key                     |
| `SUPABASE_SERVICE_ROLE_KEY`     | Project's service-role / secret key. **Server-only** |
| `NEXT_PUBLIC_SITE_URL`          | `https://your-domain`                                |
| `ANTHROPIC_API_KEY`             | Optional, enables AI match. **Server-only**          |
| `ANTHROPIC_MODEL`               | Optional model override                              |

The build command is `pnpm build`.

---

## Security model

- **Browser and server components.** Both use the anon key with the user's session. Every table has
  RLS turned on, with `user_id = auth.uid()` policies. Child rows reference their parents with
  composite `(id, user_id)` foreign keys, so a user can't attach rows to someone else's rows even
  with a leaked UUID.
- **Resume PDFs.** They live in a private bucket under `{user_id}/…`, and storage policies check
  the first path segment. Files are served through short-lived signed URLs.
- **Service-role key.** It is used in exactly one place: `lib/supabase/admin.ts`, imported only by
  the server action that deletes an account. That module is marked `server-only`.
- **Anthropic key.** It is read only by `server-only` modules (`lib/env.server.ts`). The
  `/api/ai/match` route handler is the only code that calls the API; the application page only
  checks whether a key is set.
- **SQL functions.** Analytics and follow-up SQL use `SECURITY INVOKER` functions and
  `security_invoker` views, so RLS applies to them too.

## Project layout

```
app/                 routes: (marketing) landing, (auth) login/signup/reset, app/* (protected), api/*
components/          UI, grouped by feature; components/ui holds the shadcn primitives
lib/actions/         server actions (mutations), each validated with Zod
lib/queries/         server-side reads
lib/validations/     Zod schemas shared by forms and actions
lib/supabase/        browser/server/admin clients and the session proxy helper
supabase/migrations/ schema, RLS, storage, SQL functions and views
tests/               unit, rls and e2e
```
