-- =====================================================================
-- ProX — Phase 4: game stats
-- Run once in Supabase: SQL Editor → New query → paste the whole file → Run.
--
--   • Every game belongs to one of the athlete's sports, and optionally one
--     of their teams (averages are shown per team and per school year).
--   • Basketball games use the full box score already on this table.
--     Other sports use a simple log (the box-score columns stay 0).
--   • Optional extras: final score, minutes played, started, note.
--   • Season averages and shooting percentages are NEVER stored — the app
--     always calculates them from these games.
--   • Parents log games; athletes can view (unchanged from Phase 1).
-- =====================================================================

alter table public.games
  add column if not exists sport_id       uuid references public.athlete_sports (id) on delete set null,
  add column if not exists team_id        uuid references public.athlete_teams (id) on delete set null,
  add column if not exists team_score     int check (team_score >= 0),
  add column if not exists opp_score      int check (opp_score >= 0),
  add column if not exists minutes_played int check (minutes_played between 0 and 150),
  add column if not exists started        boolean,
  add column if not exists note           text,
  add column if not exists updated_at     timestamptz not null default now();

-- Soccer (and others) can end in a tie
alter table public.games drop constraint if exists games_result_check;
alter table public.games
  add constraint games_result_check check (result in ('W', 'L', 'T'));

create trigger games_updated_at before update on public.games
  for each row execute function private.set_updated_at();

create index if not exists games_team_id_idx on public.games (team_id);

-- A game's sport and team must belong to the same athlete
create or replace function private.check_game_tags()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.sport_id is not null and not exists (
    select 1 from public.athlete_sports s where s.id = new.sport_id and s.athlete_id = new.athlete_id
  ) then
    raise exception 'That sport doesn''t belong to this athlete';
  end if;
  if new.team_id is not null and not exists (
    select 1 from public.athlete_teams t where t.id = new.team_id and t.athlete_id = new.athlete_id
  ) then
    raise exception 'That team doesn''t belong to this athlete';
  end if;
  return new;
end;
$$;

create trigger games_check_tags
  before insert or update on public.games
  for each row execute function private.check_game_tags();

-- Check: should show 1
select count(*) as phase4_ready
from information_schema.columns
where table_schema = 'public' and table_name = 'games' and column_name = 'sport_id';
