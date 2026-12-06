import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";

/**
 * Minimal stand-ins for the parts of Supabase's auth and storage schemas the
 * migrations depend on, so they can run in-process (no Docker) under PGlite.
 * auth.uid() reads the same `request.jwt.claim.sub` setting PostgREST sets.
 */
const SUPABASE_STUBS = /* sql */ `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;

  create schema auth;
  create table auth.users (
    id uuid primary key,
    email text,
    raw_user_meta_data jsonb not null default '{}'::jsonb
  );
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;

  create schema storage;
  create table storage.buckets (
    id text primary key, name text not null, public boolean default false,
    file_size_limit bigint, allowed_mime_types text[]
  );
  create table storage.objects (
    id uuid primary key default gen_random_uuid(),
    bucket_id text references storage.buckets (id),
    name text not null,
    owner uuid,
    created_at timestamptz default now()
  );
  create function storage.foldername(name text) returns text[] language sql immutable as $$
    select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1]
  $$;
  alter table storage.objects enable row level security;

  grant usage on schema auth, storage, public to anon, authenticated, service_role;
  grant all on all tables in schema storage to anon, authenticated, service_role;

  -- Mirror current hosted Supabase defaults: nothing in public is granted to the API
  -- roles automatically, so the migrations must grant what the app needs themselves.
  alter default privileges revoke execute on functions from public;
`;

export const MIGRATIONS_DIR = path.resolve(process.cwd(), "supabase/migrations");

export async function createTestDb() {
  const db = new PGlite();
  await db.exec(SUPABASE_STUBS);
  for (const file of readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith(".sql"))
    .sort()) {
    try {
      await db.exec(readFileSync(path.join(MIGRATIONS_DIR, file), "utf8"));
    } catch (error) {
      throw new Error(`Migration ${file} failed: ${(error as Error).message}`);
    }
  }
  return db;
}

/** Creates an auth user (the profile is created by the trigger). */
export async function createUser(db: PGlite, id: string, email: string) {
  await db.query("reset role");
  await db.query("insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)", [
    id,
    email,
    JSON.stringify({ full_name: email.split("@")[0] }),
  ]);
}

/** Switches the session to an authenticated user, like a PostgREST request with their JWT. */
export async function actAs(db: PGlite, userId: string) {
  await db.query("reset role");
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [userId]);
  await db.query("set role authenticated");
}

export async function actAsSuperuser(db: PGlite) {
  await db.query("reset role");
  await db.query("select set_config('request.jwt.claim.sub', '', false)");
}
