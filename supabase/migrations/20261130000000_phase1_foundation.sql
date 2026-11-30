-- =====================================================================
-- ProX — Phase 1 foundation schema
-- Run this once in Supabase: Dashboard → SQL Editor → New query →
-- paste the whole file → Run.
--
-- Roles:
--   parent  — sees/edits only their own family's data
--   athlete — sees only their own data; can log homework and complete
--             lessons. Must be invited by a parent. Only athletes aged
--             13+ (by birth year) can get a login.
--   advisor — sees and edits everything
--
-- Season averages and shooting percentages are NEVER stored: they are
-- always calculated from the games table.
-- =====================================================================

create extension if not exists pgcrypto;

-- Helper functions live in a schema that is not exposed through the API.
create schema if not exists private;

-- ---------------------------------------------------------------------
-- Shared trigger: keep updated_at current
-- ---------------------------------------------------------------------
create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- =====================================================================
-- TABLES
-- =====================================================================

create table public.families (
  id          uuid primary key default gen_random_uuid(),
  name        text not null default 'My family',
  created_at  timestamptz not null default now()
);

create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  role        text not null check (role in ('parent', 'athlete', 'advisor')),
  family_id   uuid references public.families (id) on delete set null,
  full_name   text,
  email       text,
  created_at  timestamptz not null default now(),
  -- parents and athletes always belong to a family; the advisor doesn't
  constraint profiles_family_required
    check (role = 'advisor' or family_id is not null)
);
create index profiles_family_id_idx on public.profiles (family_id);

create table public.athletes (
  id             uuid primary key default gen_random_uuid(),
  family_id      uuid not null references public.families (id) on delete cascade,
  -- the athlete's login, if they have one (13+ only). Set by the system
  -- when an invite is accepted — never by parents directly.
  user_id        uuid unique references auth.users (id) on delete set null,
  name           text not null check (length(trim(name)) > 0),
  birth_year     int  not null check (birth_year between 1990 and 2100),
  position       text,
  height_inches  int  check (height_inches between 36 and 96),
  school         text,
  grad_year      int  check (grad_year between 2000 and 2100),
  teams          jsonb not null default '[]'::jsonb,
  trainers       jsonb not null default '[]'::jsonb,
  goals          text,
  yearly_budget  int  check (yearly_budget >= 0),  -- whole US dollars
  past_injuries  text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index athletes_family_id_idx on public.athletes (family_id);
create trigger athletes_updated_at before update on public.athletes
  for each row execute function private.set_updated_at();

-- Pending/accepted athlete logins sent by a parent
create table public.athlete_invites (
  id               uuid primary key default gen_random_uuid(),
  athlete_id       uuid not null references public.athletes (id) on delete cascade,
  family_id        uuid not null references public.families (id) on delete cascade,
  email            text not null check (position('@' in email) > 1),
  invited_by       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- parent ticked "my athlete is 13 or older" (needed when birth year alone
  -- can't tell, e.g. they turn 13 this year)
  confirmed_13_plus boolean not null default false,
  linked_at        timestamptz,
  created_at       timestamptz not null default now()
);
create index athlete_invites_athlete_id_idx on public.athlete_invites (athlete_id);
create index athlete_invites_family_id_idx on public.athlete_invites (family_id);
create index athlete_invites_email_idx on public.athlete_invites (lower(email));

create table public.plans (
  id           uuid primary key default gen_random_uuid(),
  athlete_id   uuid not null references public.athletes (id) on delete cascade,
  month        date not null check (extract(day from month) = 1), -- first day of the month
  focus_areas  text[] not null default '{}',
  notes        text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (athlete_id, month)
);
create trigger plans_updated_at before update on public.plans
  for each row execute function private.set_updated_at();

create table public.assignments (
  id             uuid primary key default gen_random_uuid(),
  plan_id        uuid not null references public.plans (id) on delete cascade,
  title          text not null,
  target         text,
  sessions_goal  int not null default 0 check (sessions_goal >= 0),
  created_at     timestamptz not null default now()
);
create index assignments_plan_id_idx on public.assignments (plan_id);

create table public.homework_sessions (
  id             uuid primary key default gen_random_uuid(),
  assignment_id  uuid not null references public.assignments (id) on delete cascade,
  date           date not null default current_date,
  minutes        int  not null check (minutes between 1 and 600),
  note           text,
  logged_by      uuid not null default auth.uid() references auth.users (id) on delete set null,
  created_at     timestamptz not null default now()
);
create index homework_sessions_assignment_id_idx on public.homework_sessions (assignment_id);

create table public.games (
  id          uuid primary key default gen_random_uuid(),
  athlete_id  uuid not null references public.athletes (id) on delete cascade,
  date        date not null,
  opponent    text not null,
  result      text check (result in ('W', 'L')),
  pts  int not null default 0 check (pts >= 0),
  reb  int not null default 0 check (reb >= 0),
  ast  int not null default 0 check (ast >= 0),
  stl  int not null default 0 check (stl >= 0),
  tov  int not null default 0 check (tov >= 0),
  fgm  int not null default 0 check (fgm >= 0),
  fga  int not null default 0 check (fga >= 0),
  tpm  int not null default 0 check (tpm >= 0),
  tpa  int not null default 0 check (tpa >= 0),
  ftm  int not null default 0 check (ftm >= 0),
  fta  int not null default 0 check (fta >= 0),
  created_at  timestamptz not null default now(),
  constraint games_shots_valid check (
    fgm <= fga and tpm <= tpa and ftm <= fta and tpm <= fgm and tpa <= fga
  )
);
create index games_athlete_id_idx on public.games (athlete_id, date desc);

create table public.lessons (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  module      text not null,
  video_url   text,
  minutes     int check (minutes >= 0),
  sort_order  int not null default 0,
  created_at  timestamptz not null default now()
);

create table public.lesson_completions (
  id            uuid primary key default gen_random_uuid(),
  lesson_id     uuid not null references public.lessons (id) on delete cascade,
  athlete_id    uuid not null references public.athletes (id) on delete cascade,
  completed_at  timestamptz not null default now(),
  unique (lesson_id, athlete_id)
);
create index lesson_completions_athlete_id_idx on public.lesson_completions (athlete_id);

create table public.checkins (
  id          uuid primary key default gen_random_uuid(),
  athlete_id  uuid not null references public.athletes (id) on delete cascade,
  month       date not null check (extract(day from month) = 1),
  answers     jsonb not null default '{}'::jsonb,
  film_url    text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (athlete_id, month)
);
create trigger checkins_updated_at before update on public.checkins
  for each row execute function private.set_updated_at();

create table public.reports (
  id           uuid primary key default gen_random_uuid(),
  athlete_id   uuid not null references public.athletes (id) on delete cascade,
  month        date not null check (extract(day from month) = 1),
  content      jsonb not null default '{}'::jsonb,
  status       text not null default 'draft' check (status in ('draft', 'approved')),
  approved_at  timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (athlete_id, month),
  constraint reports_approved_has_date
    check (status = 'draft' or approved_at is not null)
);
create trigger reports_updated_at before update on public.reports
  for each row execute function private.set_updated_at();

create table public.guide_listings (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  type        text not null check (type in ('club', 'camp', 'trainer', 'showcase')),
  cost        text,          -- free text, e.g. "$2,400 / season"
  rating      text not null check (rating in ('worth_it', 'depends', 'skip')),
  take        text,          -- the advisor's honest take
  region      text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create trigger guide_listings_updated_at before update on public.guide_listings
  for each row execute function private.set_updated_at();

-- =====================================================================
-- HELPER FUNCTIONS used by the security policies
-- (security definer = they can read profiles without tripping over the
--  policies themselves)
-- =====================================================================

create or replace function private.my_role()
returns text language sql stable security definer set search_path = ''
as $$ select role from public.profiles where id = auth.uid() $$;

create or replace function private.my_family_id()
returns uuid language sql stable security definer set search_path = ''
as $$ select family_id from public.profiles where id = auth.uid() $$;

create or replace function private.is_advisor()
returns boolean language sql stable security definer set search_path = ''
as $$ select coalesce((select role = 'advisor' from public.profiles where id = auth.uid()), false) $$;

-- Is the signed-in user a parent of the family this athlete belongs to?
create or replace function private.is_parent_of(p_athlete_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.athletes a
    join public.profiles p on p.family_id = a.family_id
    where a.id = p_athlete_id and p.id = auth.uid() and p.role = 'parent'
  )
$$;

-- Is the signed-in user this athlete themselves?
create or replace function private.is_athlete_self(p_athlete_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.athletes a
    where a.id = p_athlete_id and a.user_id = auth.uid()
  )
$$;

-- Can view: advisor, a parent in the family, or the athlete themselves
create or replace function private.can_view_athlete(p_athlete_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select private.is_advisor()
      or private.is_parent_of(p_athlete_id)
      or private.is_athlete_self(p_athlete_id)
$$;

create or replace function private.assignment_athlete(p_assignment_id uuid)
returns uuid language sql stable security definer set search_path = ''
as $$
  select pl.athlete_id
  from public.assignments asg
  join public.plans pl on pl.id = asg.plan_id
  where asg.id = p_assignment_id
$$;

create or replace function private.plan_athlete(p_plan_id uuid)
returns uuid language sql stable security definer set search_path = ''
as $$ select athlete_id from public.plans where id = p_plan_id $$;

grant usage on schema private to authenticated;
grant execute on all functions in schema private to authenticated;

-- =====================================================================
-- NEW USER SETUP
-- When someone signs up:
--   • If a parent invited this email for an athlete → athlete profile,
--     linked to that athlete.
--   • Otherwise → a new family + parent profile.
-- Nobody can make themselves advisor; that's done by hand in SQL
-- (see supabase/snippets/make_me_advisor.sql).
-- =====================================================================

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  inv        record;
  new_family uuid;
  nice_name  text;
begin
  nice_name := nullif(trim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), '');

  select * into inv
  from public.athlete_invites
  where lower(email) = lower(new.email) and linked_at is null
  order by created_at desc
  limit 1;

  if found then
    insert into public.profiles (id, role, family_id, full_name, email)
    select new.id, 'athlete', inv.family_id, a.name, new.email
    from public.athletes a where a.id = inv.athlete_id;

    update public.athletes set user_id = new.id where id = inv.athlete_id;
    update public.athlete_invites set linked_at = now() where id = inv.id;
  else
    insert into public.families (name)
    values (coalesce(nice_name || '''s family', 'My family'))
    returning id into new_family;

    insert into public.profiles (id, role, family_id, full_name, email)
    values (new.id, 'parent', new_family, nice_name, new.email);
  end if;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- =====================================================================
-- INVITE RULES (enforced in the database, not just the app)
--   • Only athletes aged 13+ by birth year can get a login.
--   • If birth year says exactly 13 this year, the parent must confirm.
--   • An athlete who already has a login can't be invited again.
-- =====================================================================

create or replace function private.check_athlete_invite()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.athletes%rowtype;
  age_this_year int;
begin
  select * into a from public.athletes where id = new.athlete_id;
  if not found then
    raise exception 'Athlete not found';
  end if;

  new.family_id := a.family_id;          -- never trust the client's value
  new.email := lower(trim(new.email));

  if a.user_id is not null then
    raise exception 'This athlete already has a login';
  end if;

  age_this_year := extract(year from current_date)::int - a.birth_year;
  if age_this_year < 13 then
    raise exception 'Athletes under 13 can''t have their own login';
  end if;
  if age_this_year = 13 and not new.confirmed_13_plus then
    raise exception 'Please confirm the athlete is 13 or older';
  end if;

  return new;
end;
$$;

create trigger athlete_invites_check
  before insert on public.athlete_invites
  for each row execute function private.check_athlete_invite();

-- =====================================================================
-- COLUMN-LEVEL PROTECTION
-- Users can't change their own role/family, and nobody but the system
-- can link a login to an athlete.
-- =====================================================================

revoke update on public.profiles from authenticated;
grant update (full_name) on public.profiles to authenticated;

revoke insert, update on public.athletes from authenticated;
grant insert (family_id, name, birth_year, position, height_inches, school, grad_year,
              teams, trainers, goals, yearly_budget, past_injuries)
  on public.athletes to authenticated;
grant update (name, birth_year, position, height_inches, school, grad_year,
              teams, trainers, goals, yearly_budget, past_injuries)
  on public.athletes to authenticated;

revoke update on public.athlete_invites from authenticated;

-- Anonymous (signed-out) visitors get nothing at all.
revoke all on all tables in schema public from anon;

-- =====================================================================
-- ROW LEVEL SECURITY
-- =====================================================================

alter table public.families           enable row level security;
alter table public.profiles           enable row level security;
alter table public.athletes           enable row level security;
alter table public.athlete_invites    enable row level security;
alter table public.plans              enable row level security;
alter table public.assignments        enable row level security;
alter table public.homework_sessions  enable row level security;
alter table public.games              enable row level security;
alter table public.lessons            enable row level security;
alter table public.lesson_completions enable row level security;
alter table public.checkins           enable row level security;
alter table public.reports            enable row level security;
alter table public.guide_listings     enable row level security;

-- ---------- families ----------
create policy "families: members and advisor can view" on public.families
  for select to authenticated
  using (id = (select private.my_family_id()) or (select private.is_advisor()));

create policy "families: parent can rename own" on public.families
  for update to authenticated
  using (id = (select private.my_family_id()) and (select private.my_role()) = 'parent')
  with check (id = (select private.my_family_id()));

create policy "families: advisor manages all" on public.families
  for all to authenticated
  using ((select private.is_advisor()))
  with check ((select private.is_advisor()));

-- ---------- profiles ----------
create policy "profiles: see self" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()));

create policy "profiles: parents see their family" on public.profiles
  for select to authenticated
  using ((select private.my_role()) = 'parent'
         and family_id = (select private.my_family_id()));

create policy "profiles: advisor sees all" on public.profiles
  for select to authenticated
  using ((select private.is_advisor()));

create policy "profiles: edit own name" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy "profiles: advisor edits all" on public.profiles
  for update to authenticated
  using ((select private.is_advisor()))
  with check ((select private.is_advisor()));

-- ---------- athletes ----------
create policy "athletes: view (parent, self, advisor)" on public.athletes
  for select to authenticated
  using ((select private.can_view_athlete(id)));

create policy "athletes: parent adds to own family" on public.athletes
  for insert to authenticated
  with check ((select private.my_role()) = 'parent'
              and family_id = (select private.my_family_id()));

create policy "athletes: parent edits own family" on public.athletes
  for update to authenticated
  using ((select private.my_role()) = 'parent'
         and family_id = (select private.my_family_id()))
  with check (family_id = (select private.my_family_id()));

create policy "athletes: parent removes from own family" on public.athletes
  for delete to authenticated
  using ((select private.my_role()) = 'parent'
         and family_id = (select private.my_family_id()));

create policy "athletes: advisor manages all" on public.athletes
  for all to authenticated
  using ((select private.is_advisor()))
  with check ((select private.is_advisor()));

-- ---------- athlete_invites ----------
create policy "invites: parent views own family" on public.athlete_invites
  for select to authenticated
  using ((select private.my_role()) = 'parent'
         and family_id = (select private.my_family_id()));

create policy "invites: parent invites own athletes" on public.athlete_invites
  for insert to authenticated
  with check ((select private.is_parent_of(athlete_id))
              and invited_by = (select auth.uid()));

create policy "invites: parent cancels own family" on public.athlete_invites
  for delete to authenticated
  using ((select private.my_role()) = 'parent'
         and family_id = (select private.my_family_id()));

create policy "invites: advisor manages all" on public.athlete_invites
  for all to authenticated
  using ((select private.is_advisor()))
  with check ((select private.is_advisor()));

-- ---------- plans & assignments (written by the advisor) ----------
create policy "plans: family and advisor view" on public.plans
  for select to authenticated
  using ((select private.can_view_athlete(athlete_id)));

create policy "plans: advisor manages" on public.plans
  for all to authenticated
  using ((select private.is_advisor()))
  with check ((select private.is_advisor()));

create policy "assignments: family and advisor view" on public.assignments
  for select to authenticated
  using ((select private.can_view_athlete(private.plan_athlete(plan_id))));

create policy "assignments: advisor manages" on public.assignments
  for all to authenticated
  using ((select private.is_advisor()))
  with check ((select private.is_advisor()));

-- ---------- homework_sessions ----------
create policy "homework: family and advisor view" on public.homework_sessions
  for select to authenticated
  using ((select private.can_view_athlete(private.assignment_athlete(assignment_id))));

create policy "homework: parent or athlete logs" on public.homework_sessions
  for insert to authenticated
  with check (
    logged_by = (select auth.uid())
    and (private.is_parent_of(private.assignment_athlete(assignment_id))
         or private.is_athlete_self(private.assignment_athlete(assignment_id)))
  );

create policy "homework: parent edits family entries" on public.homework_sessions
  for update to authenticated
  using (private.is_parent_of(private.assignment_athlete(assignment_id)))
  with check (private.is_parent_of(private.assignment_athlete(assignment_id)));

create policy "homework: athlete edits own entries" on public.homework_sessions
  for update to authenticated
  using (logged_by = (select auth.uid())
         and private.is_athlete_self(private.assignment_athlete(assignment_id)))
  with check (logged_by = (select auth.uid())
              and private.is_athlete_self(private.assignment_athlete(assignment_id)));

create policy "homework: parent deletes family entries" on public.homework_sessions
  for delete to authenticated
  using (private.is_parent_of(private.assignment_athlete(assignment_id)));

create policy "homework: athlete deletes own entries" on public.homework_sessions
  for delete to authenticated
  using (logged_by = (select auth.uid())
         and private.is_athlete_self(private.assignment_athlete(assignment_id)));

create policy "homework: advisor manages" on public.homework_sessions
  for all to authenticated
  using ((select private.is_advisor()))
  with check ((select private.is_advisor()));

-- ---------- games (parents log, athletes view) ----------
create policy "games: family and advisor view" on public.games
  for select to authenticated
  using ((select private.can_view_athlete(athlete_id)));

create policy "games: parent adds" on public.games
  for insert to authenticated
  with check (private.is_parent_of(athlete_id));

create policy "games: parent edits" on public.games
  for update to authenticated
  using (private.is_parent_of(athlete_id))
  with check (private.is_parent_of(athlete_id));

create policy "games: parent deletes" on public.games
  for delete to authenticated
  using (private.is_parent_of(athlete_id));

create policy "games: advisor manages" on public.games
  for all to authenticated
  using ((select private.is_advisor()))
  with check ((select private.is_advisor()));

-- ---------- lessons (library: everyone reads, advisor writes) ----------
create policy "lessons: signed-in users view" on public.lessons
  for select to authenticated
  using (true);

create policy "lessons: advisor manages" on public.lessons
  for all to authenticated
  using ((select private.is_advisor()))
  with check ((select private.is_advisor()));

-- ---------- lesson_completions ----------
create policy "completions: family and advisor view" on public.lesson_completions
  for select to authenticated
  using ((select private.can_view_athlete(athlete_id)));

create policy "completions: parent or athlete marks done" on public.lesson_completions
  for insert to authenticated
  with check (private.is_parent_of(athlete_id) or private.is_athlete_self(athlete_id));

create policy "completions: parent or athlete un-marks" on public.lesson_completions
  for delete to authenticated
  using (private.is_parent_of(athlete_id) or private.is_athlete_self(athlete_id));

create policy "completions: advisor manages" on public.lesson_completions
  for all to authenticated
  using ((select private.is_advisor()))
  with check ((select private.is_advisor()));

-- ---------- checkins (parent fills in, athlete views) ----------
create policy "checkins: family and advisor view" on public.checkins
  for select to authenticated
  using ((select private.can_view_athlete(athlete_id)));

create policy "checkins: parent adds" on public.checkins
  for insert to authenticated
  with check (private.is_parent_of(athlete_id));

create policy "checkins: parent edits" on public.checkins
  for update to authenticated
  using (private.is_parent_of(athlete_id))
  with check (private.is_parent_of(athlete_id));

create policy "checkins: advisor manages" on public.checkins
  for all to authenticated
  using ((select private.is_advisor()))
  with check ((select private.is_advisor()));

-- ---------- reports (families only ever see APPROVED reports) ----------
create policy "reports: family sees approved" on public.reports
  for select to authenticated
  using (status = 'approved'
         and (private.is_parent_of(athlete_id) or private.is_athlete_self(athlete_id)));

create policy "reports: advisor manages" on public.reports
  for all to authenticated
  using ((select private.is_advisor()))
  with check ((select private.is_advisor()));

-- ---------- guide_listings (everyone reads, advisor writes) ----------
create policy "guide: signed-in users view" on public.guide_listings
  for select to authenticated
  using (true);

create policy "guide: advisor manages" on public.guide_listings
  for all to authenticated
  using ((select private.is_advisor()))
  with check ((select private.is_advisor()));
