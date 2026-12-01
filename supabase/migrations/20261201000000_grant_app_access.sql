-- =====================================================================
-- ProX — give signed-in users permission to reach the tables
-- Run once in Supabase: SQL Editor → New query → paste → Run.
--
-- Why: newer Supabase projects don't automatically let the app read or
-- write tables. Row Level Security (from the first migration) still
-- decides WHICH rows each person can see; this only switches the door on.
-- Safe to run more than once.
-- =====================================================================

grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;

-- Re-apply the column protections from the first migration
-- (the line above would otherwise undo them).

-- profiles: people can only change their own name; never role or family.
revoke insert, update on public.profiles from authenticated;
grant update (full_name) on public.profiles to authenticated;

-- athletes: only the system can link a login to an athlete (user_id).
revoke insert, update on public.athletes from authenticated;
grant insert (family_id, name, birth_year, position, height_inches, school, grad_year,
              teams, trainers, goals, yearly_budget, past_injuries)
  on public.athletes to authenticated;
grant update (name, birth_year, position, height_inches, school, grad_year,
              teams, trainers, goals, yearly_budget, past_injuries)
  on public.athletes to authenticated;

-- athlete_invites: create or cancel only, never edit.
revoke update on public.athlete_invites from authenticated;

-- Signed-out visitors get nothing.
revoke all on all tables in schema public from anon;

-- Check: should list 13 tables
select count(distinct table_name) as tables_app_can_read
from information_schema.role_table_grants
where grantee = 'authenticated' and table_schema = 'public' and privilege_type = 'SELECT';
