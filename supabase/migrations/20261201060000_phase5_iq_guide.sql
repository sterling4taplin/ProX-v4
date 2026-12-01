-- =====================================================================
-- ProX — Phase 5: ProX IQ lessons + spending guide
-- Run once in Supabase: SQL Editor → New query → paste the whole file → Run.
--
--   • Lessons and guide listings can be tagged with a sport
--     (empty = "All sports" / "Multi-sport").
--   • Lessons get a description; listings get a website link.
--   • Families (parents) can ask the advisor to rate a program. Each family
--     only sees its own requests; the advisor sees all of them.
-- =====================================================================

alter table public.lessons
  add column if not exists sport text
    check (sport in ('basketball', 'soccer', 'baseball_softball', 'football', 'volleyball')),
  add column if not exists description text;

alter table public.guide_listings
  add column if not exists sport text
    check (sport in ('basketball', 'soccer', 'baseball_softball', 'football', 'volleyball')),
  add column if not exists website text;

create table public.guide_requests (
  id            uuid primary key default gen_random_uuid(),
  family_id     uuid not null references public.families (id) on delete cascade,
  requested_by  uuid default auth.uid() references auth.users (id) on delete set null,
  name          text not null check (length(trim(name)) > 0),
  website       text,
  note          text,
  status        text not null default 'new' check (status in ('new', 'added', 'declined')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index guide_requests_family_id_idx on public.guide_requests (family_id);
create trigger guide_requests_updated_at before update on public.guide_requests
  for each row execute function private.set_updated_at();

grant select, insert, update, delete on public.guide_requests to authenticated;
revoke all on public.guide_requests from anon;
-- Families can create and read requests, never change their status.
revoke update on public.guide_requests from authenticated;
grant update (status) on public.guide_requests to authenticated; -- advisor only, see policy
alter table public.guide_requests enable row level security;

create policy "guide requests: parent asks for own family" on public.guide_requests
  for insert to authenticated
  with check ((select private.my_role()) = 'parent'
              and family_id = (select private.my_family_id())
              and requested_by = (select auth.uid())
              and status = 'new');

create policy "guide requests: parent sees own family" on public.guide_requests
  for select to authenticated
  using ((select private.my_role()) = 'parent' and family_id = (select private.my_family_id()));

create policy "guide requests: advisor manages" on public.guide_requests
  for all to authenticated
  using ((select private.is_advisor())) with check ((select private.is_advisor()));

-- Check: should show 1
select count(*) as phase5_ready
from information_schema.tables
where table_schema = 'public' and table_name = 'guide_requests';
