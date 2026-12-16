-- 002: realtime_events — fan-out table for the FastAPI orchestrator.
-- The backend inserts one row per domain event (application_created,
-- handoff_resolved, call_updated, …) and the frontend's Supabase Realtime
-- subscription (see src/services/apiGateway.ts → connectRealtime) receives
-- them so every browser shares one live ecosystem.

create table if not exists public.realtime_events (
  id bigint generated always as identity primary key,
  event_type text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Only the service role (backend) writes; clients may read the stream.
alter table public.realtime_events enable row level security;

drop policy if exists "realtime_events_select_authenticated" on public.realtime_events;
create policy "realtime_events_select_authenticated"
  on public.realtime_events for select
  to authenticated
  using (true);

-- Include the table in the realtime publication (idempotent).
do $$
begin
  alter publication supabase_realtime add table public.realtime_events;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;
