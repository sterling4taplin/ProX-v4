-- =====================================================================
-- ProX — Phase 3: monthly plans + homework
-- Run once in Supabase: SQL Editor → New query → paste the whole file → Run.
--
--   • Plans start as drafts; families only ever see PUBLISHED plans and
--     their assignments.
--   • Private advisor notes live in their own advisor-only table.
--   • Homework assignments can be tagged with one of the athlete's sports
--     (no tag = "General").
--   • Families can only log homework against published assignments.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Plans: draft / published
-- ---------------------------------------------------------------------
alter table public.plans
  add column if not exists status text not null default 'draft'
    check (status in ('draft', 'published')),
  add column if not exists published_at timestamptz;

-- notes = the note to the family (shown on the published plan)
comment on column public.plans.notes is 'Note to the family (visible once published)';

-- Private advisor notes: advisor only, never visible to families
create table public.plan_private_notes (
  plan_id     uuid primary key references public.plans (id) on delete cascade,
  notes       text,
  updated_at  timestamptz not null default now()
);
create trigger plan_private_notes_updated_at before update on public.plan_private_notes
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------
-- Assignments: optional sport tag + a stable order
-- ---------------------------------------------------------------------
alter table public.assignments
  add column if not exists sport_id uuid references public.athlete_sports (id) on delete set null,
  add column if not exists sort_order int not null default 0;

create or replace function private.check_assignment_sport()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.sport_id is not null and not exists (
    select 1
    from public.athlete_sports s
    join public.plans p on p.athlete_id = s.athlete_id
    where s.id = new.sport_id and p.id = new.plan_id
  ) then
    raise exception 'That sport doesn''t belong to this athlete';
  end if;
  return new;
end;
$$;

create trigger assignments_sport_tag
  before insert or update on public.assignments
  for each row execute function private.check_assignment_sport();

-- ---------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------
-- Can the signed-in user see this plan? Advisor: always. Family: once published.
create or replace function private.can_view_plan(p_plan_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select private.is_advisor() or exists (
    select 1 from public.plans p
    where p.id = p_plan_id
      and p.status = 'published'
      and (private.is_parent_of(p.athlete_id) or private.is_athlete_self(p.athlete_id))
  )
$$;

create or replace function private.assignment_plan(p_assignment_id uuid)
returns uuid language sql stable security definer set search_path = ''
as $$ select plan_id from public.assignments where id = p_assignment_id $$;

grant execute on all functions in schema private to authenticated;

-- ---------------------------------------------------------------------
-- Policies: replace "family sees everything" with "family sees published"
-- ---------------------------------------------------------------------
drop policy if exists "plans: family and advisor view" on public.plans;
create policy "plans: advisor or published to family" on public.plans
  for select to authenticated
  using ((select private.can_view_plan(id)));

drop policy if exists "assignments: family and advisor view" on public.assignments;
create policy "assignments: advisor or published to family" on public.assignments
  for select to authenticated
  using ((select private.can_view_plan(plan_id)));

-- Homework may only be logged against assignments the family can see
drop policy if exists "homework: parent or athlete logs" on public.homework_sessions;
create policy "homework: parent or athlete logs" on public.homework_sessions
  for insert to authenticated
  with check (
    logged_by = (select auth.uid())
    and private.can_view_plan(private.assignment_plan(assignment_id))
    and (private.is_parent_of(private.assignment_athlete(assignment_id))
         or private.is_athlete_self(private.assignment_athlete(assignment_id)))
  );

-- Private notes: advisor only
grant select, insert, update, delete on public.plan_private_notes to authenticated;
revoke all on public.plan_private_notes from anon;
alter table public.plan_private_notes enable row level security;
create policy "private notes: advisor only" on public.plan_private_notes
  for all to authenticated
  using ((select private.is_advisor())) with check ((select private.is_advisor()));

-- Check: should show 1
select count(*) as phase3_ready
from information_schema.columns
where table_schema = 'public' and table_name = 'plans' and column_name = 'status';
