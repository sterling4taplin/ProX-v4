-- =====================================================================
-- ProX — multi-sport profiles
-- Run once in Supabase: SQL Editor → New query → paste the whole file → Run.
-- (Supabase may warn about "destructive operations": it removes the old
--  single "position" field after copying its value over. Safe to run.)
--
--   • An athlete can play several sports, each with a position, and one is
--     marked "primary".
--   • Teams and trainers can be tagged with one of the athlete's sports
--     (trainers may be left untagged = "all sports").
--   • Any existing position is kept as Basketball (primary).
-- =====================================================================

create table public.athlete_sports (
  id          uuid primary key default gen_random_uuid(),
  athlete_id  uuid not null references public.athletes (id) on delete cascade,
  sport       text not null
              check (sport in ('basketball', 'soccer', 'baseball_softball', 'football', 'volleyball', 'other')),
  other_sport text,          -- the sport's name when sport = 'other'
  position    text,          -- position code, or free text for 'other'
  is_primary  boolean not null default false,
  sort_order  int not null default 0,
  created_at  timestamptz not null default now(),
  constraint athlete_sports_other_named
    check (sport <> 'other' or length(trim(coalesce(other_sport, ''))) > 0)
);
create index athlete_sports_athlete_id_idx on public.athlete_sports (athlete_id);
-- at most one primary sport per athlete
create unique index athlete_sports_one_primary
  on public.athlete_sports (athlete_id) where is_primary;
-- no duplicate sports (two different "other" sports are fine)
create unique index athlete_sports_no_duplicates
  on public.athlete_sports (athlete_id, sport, lower(coalesce(other_sport, '')));

-- Keep any position already entered, as Basketball (primary)
insert into public.athlete_sports (athlete_id, sport, position, is_primary)
select id, 'basketball', position, true
from public.athletes
where position is not null;

alter table public.athletes drop column if exists position;

-- Tag teams and trainers with a sport
alter table public.athlete_teams
  add column if not exists sport_id uuid references public.athlete_sports (id) on delete set null;
alter table public.athlete_trainers
  add column if not exists sport_id uuid references public.athlete_sports (id) on delete set null;

-- Teams of an athlete with one sport (e.g. carried over above) get that sport
update public.athlete_teams t
set sport_id = s.id
from public.athlete_sports s
where s.athlete_id = t.athlete_id and s.is_primary and t.sport_id is null;

-- A team/trainer may only be tagged with a sport of the SAME athlete
create or replace function private.check_sport_tag()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.sport_id is not null and not exists (
    select 1 from public.athlete_sports s
    where s.id = new.sport_id and s.athlete_id = new.athlete_id
  ) then
    raise exception 'That sport doesn''t belong to this athlete';
  end if;
  return new;
end;
$$;

create trigger athlete_teams_sport_tag
  before insert or update on public.athlete_teams
  for each row execute function private.check_sport_tag();
create trigger athlete_trainers_sport_tag
  before insert or update on public.athlete_trainers
  for each row execute function private.check_sport_tag();

-- Access: family + advisor view; parents edit; advisor manages
grant select, insert, update, delete on public.athlete_sports to authenticated;
revoke all on public.athlete_sports from anon;
alter table public.athlete_sports enable row level security;

create policy "sports: family and advisor view" on public.athlete_sports
  for select to authenticated using ((select private.can_view_athlete(athlete_id)));
create policy "sports: parent adds" on public.athlete_sports
  for insert to authenticated with check (private.is_parent_of(athlete_id));
create policy "sports: parent edits" on public.athlete_sports
  for update to authenticated
  using (private.is_parent_of(athlete_id)) with check (private.is_parent_of(athlete_id));
create policy "sports: parent deletes" on public.athlete_sports
  for delete to authenticated using (private.is_parent_of(athlete_id));
create policy "sports: advisor manages" on public.athlete_sports
  for all to authenticated
  using ((select private.is_advisor())) with check ((select private.is_advisor()));

-- Check: should show 1
select count(*) as multi_sport_ready
from information_schema.tables
where table_schema = 'public' and table_name = 'athlete_sports';
