-- Local development seed (runs after migrations on `supabase db reset`).
-- Creates a confirmed demo user and loads the sample dataset for them.
--   email:    demo@jobtrail.local
--   password: password123

do $$
declare
  demo_id uuid := '11111111-1111-4111-8111-111111111111';
begin
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change
  ) values (
    '00000000-0000-0000-0000-000000000000', demo_id, 'authenticated', 'authenticated',
    'demo@jobtrail.local', extensions.crypt('password123', extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}', '{"full_name":"Demo User"}', now(), now(),
    '', '', '', ''
  ) on conflict (id) do nothing;

  insert into auth.identities (
    id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at
  ) values (
    gen_random_uuid(), demo_id, demo_id::text,
    jsonb_build_object('sub', demo_id::text, 'email', 'demo@jobtrail.local', 'email_verified', true),
    'email', now(), now(), now()
  ) on conflict do nothing;

  -- Run the sample-data loader as the demo user (auth.uid() reads these claims).
  perform set_config('request.jwt.claim.sub', demo_id::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', demo_id, 'role', 'authenticated')::text, true);
  perform public.load_sample_data();
end;
$$;
