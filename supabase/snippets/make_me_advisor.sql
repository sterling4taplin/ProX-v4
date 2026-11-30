-- Make an account the ProX advisor (sees and edits every family).
-- 1. Sign up in the app first with the email you want to use.
-- 2. Supabase Dashboard → SQL Editor → New query → paste this →
--    change the email below → Run.
-- The empty family that sign-up created for you is removed.

with me as (
  select p.id, p.family_id
  from public.profiles p
  join auth.users u on u.id = p.id
  where lower(u.email) = lower('YOUR-EMAIL@example.com')   -- ← change this
), updated as (
  update public.profiles p
  set role = 'advisor', family_id = null
  from me
  where p.id = me.id
  returning me.family_id
)
delete from public.families f
using updated
where f.id = updated.family_id
  and not exists (select 1 from public.athletes a where a.family_id = f.id);

-- Check it worked: should show role = advisor
select email, role from public.profiles where role = 'advisor';
