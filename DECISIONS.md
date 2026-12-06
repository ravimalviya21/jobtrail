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
- **Email confirmation is on** (`enable_confirmations: true`), as the spec requires.
