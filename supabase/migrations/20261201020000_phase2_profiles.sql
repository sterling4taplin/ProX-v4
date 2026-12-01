-- =====================================================================
-- ProX — Phase 2: athlete intake + profile
-- Run once in Supabase: SQL Editor → New query → paste the whole file → Run.
--
-- What this does:
--   • Teams and trainers become their own lists (athletes can see names/types).
--   • ALL money (team season + extra costs, trainer per-session costs, yearly
--     budget) moves into parent-only tables. The database blocks athletes from
--     reading them — not just the screen.
--   • Athletes may edit ONLY their own Goals field (enforced by the database).
--   • Tracks how far a parent got through the 4-step intake.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Athlete record: remove the old (empty) money/list fields, add progress
-- ---------------------------------------------------------------------
alter table public.athletes drop column if exists teams;
alter table public.athletes drop column if exists trainers;
alter table public.athletes drop column if exists yearly_budget;

-- 0 = not started, 1–3 = last screen saved, 4 = intake finished (or skipped)
alter table public.athletes
  add column if not exists intake_step int not null default 0
  check (intake_step between 0 and 4);

-- Parents may write these athlete fields (user_id stays system-only)
revoke insert, update on public.athletes from authenticated;
grant insert (family_id, name, birth_year, position, height_inches, school, grad_year,
              goals, past_injuries, intake_step)
  on public.athletes to authenticated;
grant update (name, birth_year, position, height_inches, school, grad_year,
              goals, past_injuries, intake_step)
  on public.athletes to authenticated;

-- Fix from Phase 1: deleting a login that had logged homework failed
-- ("logged_by" was required but is cleared when that login is deleted).
alter table public.homework_sessions alter column logged_by drop not null;

-- ---------------------------------------------------------------------
-- Teams & trainers (no money in these tables)
-- ---------------------------------------------------------------------
create table public.athlete_teams (
  id          uuid primary key default gen_random_uuid(),
  athlete_id  uuid not null references public.athletes (id) on delete cascade,
  name        text not null check (length(trim(name)) > 0),
  type        text not null check (type in ('school', 'club', 'rec', 'other')),
  sort_order  int not null default 0,
  created_at  timestamptz not null default now()
);
create index athlete_teams_athlete_id_idx on public.athlete_teams (athlete_id);

create table public.athlete_trainers (
  id                  uuid primary key default gen_random_uuid(),
  athlete_id          uuid not null references public.athletes (id) on delete cascade,
  name                text not null check (length(trim(name)) > 0),
  sessions_per_month  int check (sessions_per_month between 0 and 60),
  sort_order          int not null default 0,
  created_at          timestamptz not null default now()
);
create index athlete_trainers_athlete_id_idx on public.athlete_trainers (athlete_id);

-- ---------------------------------------------------------------------
-- Money: parent + advisor only. All amounts are whole US dollars, optional.
-- ---------------------------------------------------------------------
create table public.team_costs (
  team_id      uuid primary key references public.athlete_teams (id) on delete cascade,
  season_cost  int check (season_cost >= 0),
  extra_costs  int check (extra_costs >= 0)  -- tournaments, travel, gear
);

create table public.trainer_costs (
  trainer_id        uuid primary key references public.athlete_trainers (id) on delete cascade,
  cost_per_session  int check (cost_per_session >= 0)
);

create table public.athlete_budgets (
  athlete_id     uuid primary key references public.athletes (id) on delete cascade,
  yearly_budget  int check (yearly_budget >= 0),
  updated_at     timestamptz not null default now()
);
create trigger athlete_budgets_updated_at before update on public.athlete_budgets
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------
-- Helpers for the policies
-- ---------------------------------------------------------------------
create or replace function private.team_athlete(p_team_id uuid)
returns uuid language sql stable security definer set search_path = ''
as $$ select athlete_id from public.athlete_teams where id = p_team_id $$;

create or replace function private.trainer_athlete(p_trainer_id uuid)
returns uuid language sql stable security definer set search_path = ''
as $$ select athlete_id from public.athlete_trainers where id = p_trainer_id $$;

grant execute on all functions in schema private to authenticated;

-- ---------------------------------------------------------------------
-- Athletes may change ONLY their own goals
-- ---------------------------------------------------------------------
create or replace function private.athlete_goals_only()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Only applies when the athlete themself is making the change.
  if auth.uid() is not null and old.user_id = auth.uid()
     and not private.is_advisor() then
    if (to_jsonb(new) - 'goals' - 'updated_at') is distinct from
       (to_jsonb(old) - 'goals' - 'updated_at') then
      raise exception 'Athletes can only edit their goals';
    end if;
  end if;
  return new;
end;
$$;

create trigger athletes_athlete_goals_only
  before update on public.athletes
  for each row execute function private.athlete_goals_only();

create policy "athletes: athlete edits own goals" on public.athletes
  for update to authenticated
  using ((select private.is_athlete_self(id)))
  with check ((select private.is_athlete_self(id)));

-- ---------------------------------------------------------------------
-- Access
-- ---------------------------------------------------------------------
grant select, insert, update, delete on
  public.athlete_teams, public.athlete_trainers,
  public.team_costs, public.trainer_costs, public.athlete_budgets
  to authenticated;
revoke all on
  public.athlete_teams, public.athlete_trainers,
  public.team_costs, public.trainer_costs, public.athlete_budgets
  from anon;

alter table public.athlete_teams    enable row level security;
alter table public.athlete_trainers enable row level security;
alter table public.team_costs       enable row level security;
alter table public.trainer_costs    enable row level security;
alter table public.athlete_budgets  enable row level security;

-- teams & trainers: family + advisor can view; parents edit
create policy "teams: family and advisor view" on public.athlete_teams
  for select to authenticated using ((select private.can_view_athlete(athlete_id)));
create policy "teams: parent adds" on public.athlete_teams
  for insert to authenticated with check (private.is_parent_of(athlete_id));
create policy "teams: parent edits" on public.athlete_teams
  for update to authenticated
  using (private.is_parent_of(athlete_id)) with check (private.is_parent_of(athlete_id));
create policy "teams: parent deletes" on public.athlete_teams
  for delete to authenticated using (private.is_parent_of(athlete_id));
create policy "teams: advisor manages" on public.athlete_teams
  for all to authenticated
  using ((select private.is_advisor())) with check ((select private.is_advisor()));

create policy "trainers: family and advisor view" on public.athlete_trainers
  for select to authenticated using ((select private.can_view_athlete(athlete_id)));
create policy "trainers: parent adds" on public.athlete_trainers
  for insert to authenticated with check (private.is_parent_of(athlete_id));
create policy "trainers: parent edits" on public.athlete_trainers
  for update to authenticated
  using (private.is_parent_of(athlete_id)) with check (private.is_parent_of(athlete_id));
create policy "trainers: parent deletes" on public.athlete_trainers
  for delete to authenticated using (private.is_parent_of(athlete_id));
create policy "trainers: advisor manages" on public.athlete_trainers
  for all to authenticated
  using ((select private.is_advisor())) with check ((select private.is_advisor()));

-- money: parents of that athlete + advisor ONLY (athletes see nothing)
create policy "team costs: parent manages" on public.team_costs
  for all to authenticated
  using (private.is_parent_of(private.team_athlete(team_id)))
  with check (private.is_parent_of(private.team_athlete(team_id)));
create policy "team costs: advisor manages" on public.team_costs
  for all to authenticated
  using ((select private.is_advisor())) with check ((select private.is_advisor()));

create policy "trainer costs: parent manages" on public.trainer_costs
  for all to authenticated
  using (private.is_parent_of(private.trainer_athlete(trainer_id)))
  with check (private.is_parent_of(private.trainer_athlete(trainer_id)));
create policy "trainer costs: advisor manages" on public.trainer_costs
  for all to authenticated
  using ((select private.is_advisor())) with check ((select private.is_advisor()));

create policy "budgets: parent manages" on public.athlete_budgets
  for all to authenticated
  using (private.is_parent_of(athlete_id))
  with check (private.is_parent_of(athlete_id));
create policy "budgets: advisor manages" on public.athlete_budgets
  for all to authenticated
  using ((select private.is_advisor())) with check ((select private.is_advisor()));

-- Check: should show 5
select count(*) as phase2_tables_ready
from information_schema.tables
where table_schema = 'public'
  and table_name in ('athlete_teams', 'athlete_trainers', 'team_costs',
                     'trainer_costs', 'athlete_budgets');
