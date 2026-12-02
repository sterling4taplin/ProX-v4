# ProX — Product Spec

> This is the founder's original brief, saved word for word. Decisions made
> since then are recorded under **Decisions log** at the bottom.

---

You're building ProX, a mobile-first web app for youth basketball families. I'm the founder, not a developer, so explain anything I need to do in plain, step-by-step language. I'm working from an iPad: no local terminal. I test through Netlify deploy links in Safari.

## WHAT PROX IS
A monthly subscription that gives parents a neutral expert advisor. Each family gets a development plan with homework, game stats tracking, ProX IQ video lessons, a monthly progress report (AI-drafted, approved by the advisor), and a spending guide that rates local clubs, camps, trainers and showcases as Worth it / Depends / Skip. Users: parents and athletes (ages 10–17). Coaches are NOT users. One advisor role (me) sees all families.

## STACK
- Next.js (App Router, TypeScript, Tailwind)
- Supabase: auth (email), Postgres, storage, Row Level Security
- Netlify hosting, auto-deploy from GitHub
- Claude API for report drafts (server-side only, later phase)

## DESIGN (from the ProX logo)
- Page background #F3F5F8, cards #FFFFFF, borders #E3E8EF
- Text #0D1117, secondary text #4B5563
- Dark hero panels #0F141B, accent blue #1360E6, highlight cyan #3DB8FF (only on dark panels)
- Headings: Saira, bold italic. Body: Inter.
- Phone-first layout, bottom tab bar, 44px minimum tap targets

## ROLES
- parent: sees and edits only their own family's data
- athlete: sees only their own data; can log homework and complete lessons; invited by their parent, can't sign up alone
- advisor: sees and edits everything

## DATA TABLES
families, profiles (user, role, family), athletes (name, birth_year, position, height, school, grad_year, teams, trainers, goals, yearly_budget, past_injuries), plans (athlete, month, focus_areas, notes), assignments (plan, title, target, sessions_goal), homework_sessions (assignment, date, minutes, note, logged_by), games (athlete, date, opponent, result, pts, reb, ast, stl, tov, fgm, fga, tpm, tpa, ftm, fta), lessons (title, module, video_url, minutes, sort_order), lesson_completions (lesson, athlete, completed_at), checkins (athlete, month, answers jsonb, film_url), reports (athlete, month, content jsonb, status draft/approved, approved_at), guide_listings (name, type club/camp/trainer/showcase, cost, rating worth_it/depends/skip, take, region).
Season averages and shooting percentages are always calculated from games, never stored.

## BUILD PLAN (6 phases; we do ONE at a time)
1. Foundation  2. Intake + profile  3. Plan + homework  4. Game stats  5. ProX IQ + spending guide  6. Check-ins + reports

## DO PHASE 1 ONLY NOW:
- Set up the Next.js project with the design tokens above
- Write the full database schema as a Supabase migration file, with Row Level Security policies for all three roles
- Email sign-in and sign-up for parents; parent can invite an athlete by email
- A placeholder Home screen with the bottom tab bar (Home, Reports, IQ, Guide, College)
- Netlify config so it deploys from GitHub
- A .env.example listing every environment variable; never commit real keys
- Save this whole brief as docs/SPEC.md, and create CLAUDE.md with the working rules: one phase at a time, ask before big decisions, explain my manual steps simply

When you finish, give me a numbered checklist of exactly what I must do myself (create the Supabase project, run the migration, add env variables in Netlify, etc.) and how to test that Phase 1 works on my iPad.

Ask me any questions before you start.

---

## Post-pilot roadmap

These come **after the pilot**, which starts once Phases 1–6 are live and the first real families are using ProX. As with the main plan, they're built one phase at a time.

### Phase 7: Schedule import + game-day stat reminders (added 2026-12-02)

**Schedule import**
- A parent imports a team's schedule from a **photo or screenshot**, a **PDF**, or a **link** (team website or calendar link).
- ProX reads it (Claude, server-side) and pulls out each game: date, time, opponent, location, and home or away.
- **The parent reviews and confirms before anything is saved.** They can edit, add or remove games on a review screen. Nothing is imported automatically.
- Each schedule belongs to one of the athlete's teams, and therefore one sport.
- After a scheduled game, **"Log this game"** opens the Phase 4 game form with the date, opponent and team already filled in.

**Game-day stat reminders**
- On game day, after the game should have ended, the parent gets a reminder to log stats, linking straight to the pre-filled game form.
- Reminders stop once that game is logged. Parents can turn them off.

**To decide when we start Phase 7**
- Which schedule sources matter most: photos, PDFs, and which apps or sites families actually use for links.
- The reminder channel and timing. Email needs custom SMTP (already a pre-launch item). Phone notifications need ProX installed to the home screen (iPhone/iPad iOS 16.4+) or a native app.
- What happens to uploaded photos and PDFs. My recommendation is to delete them after the games are confirmed, since schedules often list other children's names.

**Likely technical needs**
- a schedule (events) table with Row Level Security
- temporary file storage for uploads
- the Claude API key (`ANTHROPIC_API_KEY`, already listed in `.env.example`)
- a scheduled job to send reminders
- a database migration

---

## Decisions log

Founder decisions (asked before Phase 1):

| Date | Decision |
| --- | --- |
| 2026-11-30 | **Only athletes 13+ get a login.** Under-13 athletes are parent-managed: the parent logs homework, games and lessons for them. Because we store birth *year* only, an athlete who turns 13 this year can be invited only after the parent ticks "already turned 13". Enforced in the database too. (Reason: US COPPA rules for under-13 accounts. Have a lawyer review before launch.) |
| 2026-11-30 | **Families can have several athletes** (siblings). |
| 2026-11-30 | **Supabase region: US West.** |
| 2026-11-30 | Code lives in a GitHub repo the founder creates; Netlify deploys from it. |

Technical choices made during Phase 1 (small, reversible):

- **Who writes what** (fits "parent edits own family's data" while keeping the advisor's work protected):
  - Plans, assignments, lessons and guide listings are written by the **advisor only**. Families can read their own plans and assignments; everyone signed in can read lessons and the guide.
  - Games and check-ins: **parents** add and edit for their athletes; athletes can view.
  - Homework: parents and athletes can log. Athletes can edit or delete only entries they logged.
  - Lesson completions: parents and athletes can mark and unmark.
  - Reports: families see **approved** reports only. Drafts are visible to the advisor alone.
- Added an `athlete_invites` table and an `athletes.user_id` column, which link an athlete's login to their athlete record.
- `profiles.email` is stored for display. Height is stored as `height_inches`, and `yearly_budget` as whole dollars. `teams` and `trainers` are flexible lists (JSON), to be shaped in Phase 2.
- The advisor role is granted by hand with `supabase/snippets/make_me_advisor.sql`. Nobody can make themselves advisor from the app.
- Next.js "Cache Components" is turned off. Every screen is personal, so pages render fresh each time.
- Storage buckets (for film uploads) are deferred to Phase 6, where they're first needed.
- **Logo (2026-12-01):** the founder's official "ProX Performance" logo (`src/assets/prox-logo.png`, resized from a 2020px transparent PNG) replaces the text wordmark. It has a blue glow made for dark backgrounds, so it only appears on dark surfaces. The signed-in header became dark (`bg-hero`) to match. The header uses the shorter "PROX" logo (`src/assets/prox-logo-short.png`), and the full logo is shown large on the sign-in screens. The founder's square "X" is the browser-tab and home-screen icon (`src/app/icon.png`, `src/app/apple-icon.png`).
- The app works with Supabase's **standard email templates**: on the free plan they can't be edited without custom SMTP. Sign-up and reset links come back with a code that `/auth/confirm` handles. Athlete invite links land on `/auth/accept-invite`, which signs the athlete in from the browser. Standard sign-up and reset links work best when opened in the same browser that requested them. The custom templates in `supabase/email-templates.md` are optional for later. They need custom SMTP, which is required before launch anyway, because Supabase's built-in email only sends to team members, a few per hour.
- Newer Supabase projects don't automatically give the app permission to reach tables. Migration `20261201000000_grant_app_access.sql` grants it explicitly and re-applies the column protections. Row Level Security still decides which rows each person sees.
- If someone is signed in but their profile can't load, the app shows `/account-problem` instead of bouncing between pages.

Phase 2 decisions (founder, 2026-12-01):

- **Guided intake, then an editable profile.** There are 4 screens, each saved on its own: (1) position, height, grad year; (2) school and teams; (3) trainers and goals; (4) budget and injuries, with "Skip for now". The profile page has an Edit link per section.
- **Teams** have a name, a type (school, club/AAU, rec, other), an optional season cost, and optional extra costs (tournaments, travel, gear). **Trainers** have a name, sessions per month, and an optional cost per session.
- **Athletes can edit only their Goals.** Everything else is parent-only. **Budget and all costs are hidden from athletes entirely**, enforced by the database: money lives in the parent-only tables `team_costs`, `trainer_costs` and `athlete_budgets`. Athletes can see team and trainer names, and past injuries.
- The **advisor** gets a family list with read-only profiles. Each athlete is tagged Complete or Incomplete, with a "No budget yet" note when the budget was skipped.
- **Profile complete** means screens 1–3 are filled in: position, height, grad year, school and goals. Teams and trainers are optional.
- Technical: the old `athletes.teams`, `trainers` and `yearly_budget` columns were replaced by the tables above, and `athletes.intake_step` (0–4) tracks intake progress. Also fixed: `homework_sessions.logged_by` can now be cleared, so deleting a login no longer fails.

Multi-sport decisions (founder, 2026-12-01):

- **The profile is multi-sport now; the rest of the app stays basketball-first** until those phases are built. Game stats (Phase 4), ProX IQ lessons and the spending guide will be made multi-sport when we build them.
- **Sports:** Basketball (PG, SG, SF, PF, C); Soccer (goalkeeper, defender, midfielder, forward); Baseball/Softball (pitcher, catcher, infield, outfield); Football (QB, RB, WR, TE, OL, DL, LB, DB, K/P); Volleyball (setter, outside hitter, opposite, middle blocker, libero/DS); and **Other sport**, where the sport name and position are typed in so no family gets blocked.
- An athlete can play **several sports**, each with one position. The parent marks one as **primary**, and the app leads with it. Teams are tagged with a sport, and trainers with a sport or "All sports".
- Technical: there is a new `athlete_sports` table with one primary per athlete and no duplicate sports. `athletes.position` was removed after its value was copied over as Basketball (primary). Teams and trainers have `sport_id`, and a trigger stops them being tagged with another athlete's sport. "Profile complete" now means a primary sport with a position, plus height, grad year, school and goals.

Opening animation (founder, 2026-12-02):

- **ProX opening animation** from the founder's "ProX Intro Developer Handoff": after sign-in, the official metallic X appears, holds, zooms toward the viewer and fades into the app (about 1.8 seconds; timing, easing and colours unchanged from the handoff). Code: `src/components/ProXIntro.tsx`, styles in `globals.css` (plain classes: this app's Turbopack CSS rule makes CSS Modules global, so module class names don't exist), wrapped around the signed-in layout.
- Plays **once per account per browser tab**, using sessionStorage key `prox:intro:v1:<userId>` (no tokens stored). Refreshing and moving between pages don't replay it. **Sign out clears the key**, so it plays again on the next sign-in.
- Skipped when the device asks for **reduced motion**. **Fails open:** if the logo can't load within 1.5 seconds, or the browser can't animate, the app opens straight away.
- Technical: a tiny inline script marks the page before first paint when the intro already played, so a refresh shows the app immediately instead of waiting for JavaScript.
- The X is served through Next's image optimiser (about 20–50 KB instead of the 1.1 MB original, same artwork) and **preloaded on the sign-in screen**, so it's ready the moment sign-in finishes.
- **Header logo** is now the official full PROX logo (`public/brand/prox-logo.png`, 145px wide). Both logo PNGs are the handoff files, byte for byte. The sign-in screens still use the existing `Wordmark`.

## Phase 1 status (2026-12-01)

Live at https://prox-v4.netlify.app (Netlify project `prox-v4`, Supabase project `prox`, US West).

Done and tested by the founder on iPad: parent sign-up, email confirmation, sign-in and sign-out, Home with role label and tab bar, placeholder tabs, adding athletes (the under-13 rule shows correctly), and the advisor role. The founder's own account is now the advisor; their test family (Test Kid, Test teen) remains. Both migrations have been run.

Still to do:
- **Before launch:** set up custom SMTP, then the ProX email templates (`supabase/email-templates.md`). Make the Netlify project public. Rotate the Supabase secret key (part of it appeared in a photo). Have a lawyer review the COPPA position.

## Phase 2 status (2026-12-01)

Live. Founder-tested on iPad as a test parent (sterling4taplin@gmail.com; the founder's advisor account is taplin4@outlook.com):
- the 4-step intake with two sports (Basketball primary, Soccer), sport-tagged teams with costs, a trainer, goals, and "Skip for now"
- editing the budget afterwards
- the advisor list, read-only profile and money visibility

All migrations up to `20261201030000_multi_sport.sql` have been run.

Athlete view tested (2026-12-01). The parent invited Maya as `sterling4taplin+maya@gmail.com` (a Gmail "+" alias, added to the Supabase team so the built-in email would deliver). The invite link, set-password and athlete Home all worked. On her profile Maya sees teams and trainers with no costs, a "Health" section with no budget, and no Edit links; she can edit and save only her Goals. This also completes the Phase 1 invite test.

## Phase 3 decisions (founder, 2026-12-01)

- **One plan per athlete per month.** Each homework assignment is tagged with one of the athlete's sports, or "General". Families can **filter the plan by sport**.
- **Draft, then Publish.** Families only ever see published plans, and can only log homework against published assignments (enforced by the database). The advisor can unpublish a plan to hide it again.
- **Notes:** `plans.notes` is the note to the family. Private advisor notes live in the advisor-only `plan_private_notes` table.
- **Extras:**
  - **Copy last month's plan** (copies focus areas, notes, assignments and private notes into a new draft)
  - **Progress bars**: sessions done vs goal, plus minutes
  - **Advisor homework overview** on Home, with athletes "Behind" pace listed first. "Behind" means sessions done is more than 25 points of the goal below the share of the month that has passed.
- "This month" follows **US Pacific time** (`src/lib/months.ts`).
- Families log a session's date (not in the future), minutes (1–600) and an optional note. Parents can delete any family session; athletes only their own. Deleting an assignment that has logged sessions asks the advisor to confirm first, because its sessions go with it.

## Phase 3 status (2026-12-01)

Live and founder-tested on iPad in all three roles. Migration `20261201040000_phase3_plans.sql` has been run.
- **Advisor:** wrote Maya's December plan (2 focus areas, 3 assignments tagged Basketball, Soccer and General, a family note and a private note), saved a draft, published it, and edited it while published (changed a sport tag). The Home homework overview shows Maya "2/24 · On track" and the athletes without a plan as "No plan".
- **Parent:** sees the plan without the private notes or an Edit button, logged a session, and the sport filter chips work.
- **Athlete:** sees homework progress on Home and logged a session. She can delete her own session but not the parent's.

## Phase 4 decisions (founder, 2026-12-01)

- **Basketball** gets the full box score from the brief. **Other sports** get a simple game log: date, opponent, result (W/L/T), team, and the optional extras. Sport-specific stats for other sports can come later.
- **Only parents log and edit games.** Athletes and the advisor view them.
- **Averages are grouped by school year (Aug–Jul) and by team.** Each game is tagged with one of the athlete's sports and, optionally, one of their teams. Basketball also shows the last 5 games once more than 5 have been played.
- **Every extra is optional** (final score, minutes played, starter/bench, note), and they sit under "More details". If the result is left blank but both scores are entered, the app works out W/L/T.
- Basketball points fill in automatically from the shots (2×FGM + 3PM + FTM) if left blank. Made can't exceed attempted, and 3-pointers count inside field goals.
- **Season averages and shooting percentages are never stored.** They're calculated in `src/lib/games.ts`, and percentages use season totals (made ÷ attempted), not an average of each game's percentage.
- Technical: `games` gained `sport_id`, `team_id`, `team_score`, `opp_score`, `minutes_played`, `started`, `note` and `updated_at`; `result` now also allows `T`. A trigger stops a game being tagged with another athlete's sport or team.

App-store question (2026-12-01): ProX stays a web app (home-screen install) until Phase 6. Wrapping it as an App Store app later reuses this code. Check Apple's in-app payment rules for the subscription before doing that.

## Phase 4 status (2026-12-01)

Live and founder-tested on iPad. Migration `20261201050000_phase4_games.sql` has been run.
- **Parent:** logged a basketball game with the box score and extras. The averages showed exactly as expected (PPG 14.0, FG% 50.0%, 3P% 25.0%, FT% 50.0%, W 54–48). The parent also logged a soccer game.
- **Athlete:** Maya sees the same stats and the sport chips, with no "Log a game" button.

## Phase 5 decisions (founder, 2026-12-01)

- **ProX IQ videos are YouTube or Vimeo links** (upload as "Unlisted"). Links are turned into privacy-friendly players (`src/lib/video.ts`, using youtube-nocookie). Other sites are rejected.
- **Lessons are tagged with a sport, or "All sports".** Each athlete sees lessons for their own sports plus "All sports" first. The rest sit under "Lessons for other sports". Lessons are grouped by module and ordered by `sort_order`.
- Parents and athletes can mark a lesson complete or not done. Parents choose which athlete when there are siblings.
- **Spending guide:** listings are tagged with a sport (or "Multi-sport") and have an optional website. Families filter by **type** and **sport**, and **search** by name or region. A sport filter also shows multi-sport listings. Listings are sorted Worth it, then Depends, then Skip.
- **"Ask about a program":** parents send the advisor a program name, link and question (`guide_requests`). Each family sees only its own requests and their status (Waiting, Added to guide, Not adding). The advisor has a Requests inbox, and "Add to guide" pre-fills the listing form, then marks the request added.

## Hosting note (2026-12-01)

The Phase 5 deploy was **skipped by Netlify: "account credit usage exceeded"** on the free plan, after about 20 builds in one day. Phase 5 code is on `main`, and its migration has been run. The live site keeps running Phase 4 until credits are restored (by upgrading the plan or waiting for the monthly reset), then Deploys → Trigger deploy. To save credits, `netlify.toml` now skips builds when only docs or `*.md` files change, and fixes should be batched into fewer pushes.
