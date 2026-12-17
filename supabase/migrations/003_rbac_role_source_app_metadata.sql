-- ══════════════════════════════════════════════════════════════
-- BSS Global — 003_rbac_role_source_app_metadata.sql
--
-- SECURITY: staff roles must come from server-controlled claims only.
--
-- Fixes the privilege-escalation hole in 001's
-- "users: profile self-insert on signup" policy, which let an
-- authenticated client insert their own `users` row with ANY role —
-- including `super_admin` — and then pass every `app_is_super_admin()`
-- RLS check.
--
-- Role source of truth (in order):
--   1. service_role / admin tooling (explicit row values — kept as-is)
--   2. `app_metadata.role` from the verified JWT (service-role writable)
--   3. the column default (`visa_consultant`) for bare signups
--
-- `user_metadata` is client-writable and is NEVER consulted.
-- Apply with: supabase db push  (or psql -f on the linked project)
-- ══════════════════════════════════════════════════════════════

begin;

-- Valid staff roles from the token's app_metadata (server-writable), else null.
create or replace function app_role_from_token()
returns user_role
language plpgsql stable
as $$
declare
  raw text;
begin
  raw := coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '');
  if raw in ('super_admin', 'senior_manager', 'work_permit_b2b', 'visa_consultant') then
    return raw::user_role;
  end if;
  return null;
end;
$$;

-- Force the role/department of new `users` rows to server-controlled values.
create or replace function users_role_from_app_metadata()
returns trigger
language plpgsql
as $$
begin
  -- service_role (admin tooling / provisioning scripts) may set any role.
  if (auth.jwt() ->> 'role') = 'service_role' then
    return new;
  end if;
  -- Everyone else: the role comes from app_metadata.role (never from the
  -- client-supplied row, never from user_metadata).
  new.role := coalesce(app_role_from_token(), 'visa_consultant'::user_role);
  return new;
end;
$$;

drop trigger if exists users_role_source on users;
create trigger users_role_source
  before insert or update on users
  for each row execute function users_role_from_app_metadata();

-- Belt-and-braces: self-inserts can never carry a privileged role.
drop policy if exists "users: profile self-insert on signup" on users;
create policy "users: profile self-insert on signup"
  on users for insert to authenticated
  with check (
    id = auth.uid()
    and role = coalesce(app_role_from_token(), 'visa_consultant'::user_role)
  );

commit;
