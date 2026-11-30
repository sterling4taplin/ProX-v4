# ProX — working rules for Claude

@AGENTS.md

Read `docs/SPEC.md` before any work. It holds the founder's brief and the decisions log.

## Who you're working with
- The founder is **not a developer** and works from an **iPad with no terminal**.
  They test only through Netlify deploy links in Safari.
- Explain anything they must do themselves in **plain, numbered, step-by-step
  language**. Name the exact screen and button (e.g. "Supabase → SQL Editor →
  New query → paste → Run"). Avoid jargon, or explain it in one short phrase.
- Never ask them to run commands locally. Anything they must do happens in a
  web dashboard (GitHub, Supabase, Netlify) or in Safari.

## How we work
1. **One phase at a time.** Only build the phase the founder asks for. Don't
   start the next phase or add features from a later phase "while you're in there".
2. **Ask before big decisions.** These include new tables or roles, changes to
   who can see or edit what, new paid services, new libraries with real
   weight, pricing, legal or privacy topics (especially under-13 athletes), and
   anything that's hard to undo. Small, reversible technical choices are fine:
   make them and record them in the decisions log in `docs/SPEC.md`.
3. **End every phase** with:
   - a numbered checklist of the founder's manual steps, and
   - how to test it on the iPad, step by step, including what "working" looks like.
4. Keep `docs/SPEC.md` → *Decisions log* up to date.

## Technical rules
- Stack: Next.js (App Router, TypeScript, Tailwind v4), Supabase, Netlify.
  This Next.js version has breaking changes. Check `node_modules/next/dist/docs/`
  before using an API you're not sure of. Middleware is now `src/proxy.ts`.
- **Database changes are new migration files** in `supabase/migrations/`
  (never edit one the founder already ran). Each must be safe to paste into the
  Supabase SQL Editor and run once.
- **Every table has Row Level Security** with policies for parent, athlete
  and advisor. Test new policies before shipping: a throwaway local Postgres
  with stubbed `auth.users`/`auth.uid()` works well.
- Only athletes aged 13+ (by birth year) can have logins. This is enforced in
  the database (`private.check_athlete_invite`) and in the app (`src/lib/age.ts`).
- **Season averages and shooting percentages are always calculated from
  `games`, never stored.**
- Secrets: never commit real keys. Every variable is listed in `.env.example`;
  real values live in Netlify. The Supabase secret key and the Claude API key are
  **server-only** (`import "server-only"`). The Claude API is called only from
  the server.
- Use the user's own Supabase client (`src/lib/supabase/server.ts`) by default,
  so RLS applies. The admin client (`src/lib/supabase/admin.ts`) bypasses RLS:
  use it only when unavoidable, and check permissions first.
- Design tokens live in `src/app/globals.css` (`bg-page`, `bg-card`,
  `border-line`, `text-ink`, `text-muted`, `bg-hero`, `text-accent`,
  `text-highlight`). Cyan `highlight` appears **only on dark hero panels**.
  Headings use Saira bold italic and body text uses Inter. Design phone-first,
  with tap targets of at least 44px (`min-h-tap`).
- Before saying something works, run `npm run lint` and `npm run build`.
