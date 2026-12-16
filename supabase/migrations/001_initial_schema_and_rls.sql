-- ══════════════════════════════════════════════════════════════
-- BSS Global — 001_initial_schema_and_rls.sql
-- 9 core relational tables + strict Postgres Row-Level Security
-- enforcing department-scoped RBAC across all three portals.
--
-- Roles (enum) mirror src/types/ecosystem.ts exactly:
--   super_admin · senior_manager · work_permit_b2b · visa_consultant
--
-- Apply with: supabase db push  (or psql -f on the linked project)
-- Demo seed data intentionally lives in src/data/fixtures.ts and is
-- NOT inserted here — migrations hold structure & policy only.
-- ══════════════════════════════════════════════════════════════

begin;

create extension if not exists pgcrypto;

-- ────────────────────────────────────────────────────────────
-- Enums
-- ────────────────────────────────────────────────────────────

create type user_role as enum (
  'super_admin', 'senior_manager', 'work_permit_b2b', 'visa_consultant'
);

create type department as enum (
  'management', 'client_care', 'work_permit_b2b', 'visa_ops', 'ai_ops'
);

create type attendance_status as enum ('present', 'late', 'absent', 'on_leave');

create type booking_kind as enum ('visa', 'flight', 'hotel', 'combo');

create type application_status as enum (
  'docs_pending', 'docs_verified', 'travel_docs_issued',
  'embassy_scheduled', 'visa_approved', 'delivered', 'rejected'
);

create type visa_category as enum (
  'e_visa', 'eta', 'tourist', 'business', 'work_employment'
);

create type fulfillment_kind as enum (
  'flight_reservation', 'hotel_voucher', 'medical_insurance',
  'travel_itinerary', 'cover_letter', 'certified_translation', 'legalization'
);

create type call_status as enum (
  'ringing', 'active', 'on_hold', 'transferring', 'ended'
);

create type handoff_status as enum ('open', 'in_progress', 'resolved', 'handed_back');

-- ────────────────────────────────────────────────────────────
-- updated_at trigger helper
-- ────────────────────────────────────────────────────────────

create or replace function set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ────────────────────────────────────────────────────────────
-- 1. users — Users / Roles
-- ────────────────────────────────────────────────────────────

create table users (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  full_name text not null,
  role user_role not null default 'visa_consultant',
  department department not null default 'visa_ops',
  avatar_color text not null default '#0B2545',
  created_at timestamptz not null default now()
);

-- ────────────────────────────────────────────────────────────
-- 2. staff_attendance — Staff Attendance
-- ────────────────────────────────────────────────────────────

create table staff_attendance (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users (id) on delete cascade,
  status attendance_status not null default 'absent',
  check_in_at timestamptz,
  check_out_at timestamptz,
  with_client_now boolean not null default false,
  active_file_count integer not null default 0 check (active_file_count >= 0),
  conversion_rate numeric(5, 4) not null default 0 check (conversion_rate between 0 and 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index staff_attendance_user_idx on staff_attendance (user_id, created_at desc);

create trigger staff_attendance_updated_at
  before update on staff_attendance
  for each row execute function set_updated_at();

-- ────────────────────────────────────────────────────────────
-- 3. countries — Countries / Visa Rules
--    visa_rules holds one rule object per category
--    (category, processingHours, validityDays, maxStayDays,
--     feeUsd, approvalRate, badges[], requiredDocs[]) — matching
--    the VisaRule interface in src/types/ecosystem.ts.
-- ────────────────────────────────────────────────────────────

create table countries (
  id uuid primary key default gen_random_uuid(),
  iso2 char(2) not null unique,
  name text not null,
  flag_emoji text not null,
  region text not null,
  visa_rules jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

create trigger countries_updated_at
  before update on countries
  for each row execute function set_updated_at();

-- ────────────────────────────────────────────────────────────
-- 4. applications — Applications / Bookings
-- ────────────────────────────────────────────────────────────

create table applications (
  id text primary key, -- human-readable APP-#### ids from the gateway
  kind booking_kind not null,
  client_user_id uuid references users (id) on delete set null,
  client_name text not null,
  target_iso2 char(2) not null references countries (iso2),
  category visa_category,
  status application_status not null default 'docs_pending',
  applicant jsonb not null, -- ApplicantProfile
  breakdown jsonb not null, -- PriceBreakdown (line items, totals)
  milestones jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index applications_client_idx on applications (client_user_id, created_at desc);
create index applications_status_idx on applications (status);
create index applications_category_idx on applications (category);

create trigger applications_updated_at
  before update on applications
  for each row execute function set_updated_at();

-- ────────────────────────────────────────────────────────────
-- 5. fulfillment_assets — Auto-Fulfillment Assets
-- ────────────────────────────────────────────────────────────

create table fulfillment_assets (
  id text primary key,
  application_id text not null references applications (id) on delete cascade,
  kind fulfillment_kind not null,
  title text not null,
  voucher_ref text not null,
  preview_url text not null default '',
  issued_at timestamptz not null default now()
);

create index fulfillment_assets_app_idx on fulfillment_assets (application_id);

-- ────────────────────────────────────────────────────────────
-- 6. voice_agents — AI Voice Agents / Skills
--    skills jsonb: { languages[], tone, enabledSkills[] }
-- ────────────────────────────────────────────────────────────

create table voice_agents (
  id text primary key,
  codename text not null unique,
  specialty text not null,
  status text not null default 'live' check (status in ('live', 'training', 'paused')),
  skills jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create trigger voice_agents_updated_at
  before update on voice_agents
  for each row execute function set_updated_at();

-- ────────────────────────────────────────────────────────────
-- 7. voice_call_logs — Voice Call Logs
--    transcript jsonb: [{ speaker, text, atMs }]
-- ────────────────────────────────────────────────────────────

create table voice_call_logs (
  id text primary key,
  agent_id text not null references voice_agents (id) on delete cascade,
  caller_name text not null,
  caller_phone text not null,
  topic text not null,
  status call_status not null default 'ringing',
  started_at timestamptz not null default now(),
  duration_seconds integer not null default 0 check (duration_seconds >= 0),
  latency_ms integer not null default 0 check (latency_ms >= 0),
  transcript jsonb not null default '[]'::jsonb
);

create index voice_call_logs_status_idx on voice_call_logs (status, started_at desc);

-- ────────────────────────────────────────────────────────────
-- 8. handoff_tickets — Handoff Tickets
-- ────────────────────────────────────────────────────────────

create table handoff_tickets (
  id text primary key,
  call_log_id text references voice_call_logs (id) on delete set null,
  application_id text references applications (id) on delete set null,
  department department not null,
  assigned_user_id uuid references users (id) on delete set null,
  summary text not null,
  notes text[] not null default '{}',
  status handoff_status not null default 'open',
  escalated boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index handoff_tickets_dept_idx on handoff_tickets (department, status);
create index handoff_tickets_assignee_idx on handoff_tickets (assigned_user_id);

create trigger handoff_tickets_updated_at
  before update on handoff_tickets
  for each row execute function set_updated_at();

-- ────────────────────────────────────────────────────────────
-- 9. office_consultations — Office Consultations (QR passes)
--    qr_pass / pre_meeting_brief jsonb mirror QrEntryPass and
--    PreMeetingBrief in src/types/ecosystem.ts.
-- ────────────────────────────────────────────────────────────

create table office_consultations (
  id text primary key,
  client_user_id uuid references users (id) on delete set null,
  client_name text not null,
  consultant_user_id uuid not null references users (id) on delete cascade,
  slot_start timestamptz not null,
  slot_end timestamptz not null,
  purpose text not null,
  qr_pass jsonb not null,
  pre_meeting_brief jsonb not null default '{}'::jsonb,
  checked_in_at timestamptz,
  created_at timestamptz not null default now(),
  constraint slot_order check (slot_end > slot_start)
);

create index office_consultations_slot_idx on office_consultations (slot_start);
create index office_consultations_consultant_idx on office_consultations (consultant_user_id);

-- ══════════════════════════════════════════════════════════════
-- Row-Level Security — department-scoped RBAC
-- ══════════════════════════════════════════════════════════════

-- Helper: role/department of the calling user (SECURITY DEFINER so
-- policies can read `users` without recursing into users' own RLS).
create or replace function app_current_role()
returns user_role
language sql stable security definer
set search_path = public
as $$
  select role from public.users where id = auth.uid();
$$;

create or replace function app_current_department()
returns department
language sql stable security definer
set search_path = public
as $$
  select department from public.users where id = auth.uid();
$$;

create or replace function app_is_manager()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select coalesce(app_current_role() in ('super_admin', 'senior_manager'), false);
$$;

create or replace function app_is_super_admin()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select coalesce(app_current_role() = 'super_admin', false);
$$;

-- Enable RLS on every table (deny-by-default; policies grant access)
alter table users enable row level security;
alter table staff_attendance enable row level security;
alter table countries enable row level security;
alter table applications enable row level security;
alter table fulfillment_assets enable row level security;
alter table voice_agents enable row level security;
alter table voice_call_logs enable row level security;
alter table handoff_tickets enable row level security;
alter table office_consultations enable row level security;

-- ── users ──────────────────────────────────────────────────

create policy "users: staff directory visible to authenticated staff"
  on users for select to authenticated
  using (true);

create policy "users: only super_admin grants/revokes roles or departments"
  on users for update to authenticated
  using (app_is_super_admin())
  with check (app_is_super_admin());

create policy "users: profile self-insert on signup"
  on users for insert to authenticated
  with check (id = auth.uid());

-- ── staff_attendance ───────────────────────────────────────

create policy "attendance: managers see everyone; staff see themselves"
  on staff_attendance for select to authenticated
  using (app_is_manager() or user_id = auth.uid());

create policy "attendance: check-in/out by self or managers"
  on staff_attendance for insert to authenticated
  with check (user_id = auth.uid() or app_is_manager());

create policy "attendance: corrections by self or managers"
  on staff_attendance for update to authenticated
  using (user_id = auth.uid() or app_is_manager())
  with check (user_id = auth.uid() or app_is_manager());

-- ── countries ──────────────────────────────────────────────

create policy "countries: readable by all staff"
  on countries for select to authenticated
  using (true);

create policy "countries: visa-law sync is manager-tier"
  on countries for insert to authenticated
  with check (app_is_manager());

create policy "countries: visa-law updates are manager-tier"
  on countries for update to authenticated
  using (app_is_manager())
  with check (app_is_manager());

-- ── applications (financial + PII — tightest scoping) ──────

create policy "applications: managers see all; officers see own category"
  on applications for select to authenticated
  using (
    app_is_manager()
    or (
      app_current_role() = 'work_permit_b2b'
      and category = 'work_employment'
    )
    or (
      app_current_role() = 'visa_consultant'
      and (category is distinct from 'work_employment')
    )
  );

create policy "applications: staff create orders on behalf of clients"
  on applications for insert to authenticated
  with check (app_is_manager() or app_current_role() in ('work_permit_b2b', 'visa_consultant'));

create policy "applications: status updates within scope"
  on applications for update to authenticated
  using (
    app_is_manager()
    or (
      app_current_role() = 'work_permit_b2b'
      and category = 'work_employment'
    )
    or (
      app_current_role() = 'visa_consultant'
      and (category is distinct from 'work_employment')
    )
  );

-- ── fulfillment_assets (inherit parent application scope) ──

create policy "assets: visible with their parent application"
  on fulfillment_assets for select to authenticated
  using (
    exists (
      select 1 from applications a
      where a.id = fulfillment_assets.application_id
    )
    and (
      app_is_manager()
      or exists (
        select 1 from applications a
        where a.id = fulfillment_assets.application_id
          and (
            (app_current_role() = 'work_permit_b2b' and a.category = 'work_employment')
            or (app_current_role() = 'visa_consultant' and a.category is distinct from 'work_employment')
          )
      )
    )
  );

create policy "assets: generated by staff within application scope"
  on fulfillment_assets for insert to authenticated
  with check (
    exists (select 1 from applications a where a.id = fulfillment_assets.application_id)
  );

-- ── voice_agents ───────────────────────────────────────────

create policy "agents: readable by all staff"
  on voice_agents for select to authenticated
  using (true);

create policy "agents: skill studio writes are manager-tier"
  on voice_agents for insert to authenticated
  with check (app_is_manager());

create policy "agents: skill updates are manager-tier"
  on voice_agents for update to authenticated
  using (app_is_manager())
  with check (app_is_manager());

-- ── voice_call_logs ────────────────────────────────────────

create policy "calls: readable by all staff (Listen Live)"
  on voice_call_logs for select to authenticated
  using (true);

-- Writes come from the telephony worker (service role, bypasses RLS).

-- ── handoff_tickets (department-scoped queue) ──────────────

create policy "handoffs: managers see all; staff see their department"
  on handoff_tickets for select to authenticated
  using (
    app_is_manager()
    or department = app_current_department()
    or assigned_user_id = auth.uid()
  );

create policy "handoffs: AI + staff create tickets in scope"
  on handoff_tickets for insert to authenticated
  with check (
    app_is_manager()
    or department = app_current_department()
  );

create policy "handoffs: resolve/log within department scope"
  on handoff_tickets for update to authenticated
  using (
    app_is_manager()
    or department = app_current_department()
    or assigned_user_id = auth.uid()
  )
  with check (
    app_is_manager()
    or department = app_current_department()
    or assigned_user_id = auth.uid()
  );

-- ── office_consultations ───────────────────────────────────

create policy "desk: all staff see the office schedule"
  on office_consultations for select to authenticated
  using (true);

create policy "desk: booking requires book_office_slot tier (all staff roles)"
  on office_consultations for insert to authenticated
  with check (app_current_role() in ('super_admin', 'senior_manager', 'work_permit_b2b', 'visa_consultant'));

create policy "desk: check-in desk updates"
  on office_consultations for update to authenticated
  using (app_is_manager() or consultant_user_id = auth.uid())
  with check (app_is_manager() or consultant_user_id = auth.uid());

commit;
