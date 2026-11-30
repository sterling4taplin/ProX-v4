# ProX

A mobile-first web app for youth basketball families. See [docs/SPEC.md](docs/SPEC.md)
for the product brief and the decisions log, and [CLAUDE.md](CLAUDE.md) for the working rules.

## Where things live
- `src/app/(auth)/`: sign in, sign up, forgot password
- `src/app/(app)/`: signed-in screens with the bottom tab bar (Home, Reports, IQ, Guide, College) and Family
- `src/app/auth/confirm/`: where every email link lands
- `src/proxy.ts`: keeps people signed in and sends signed-out visitors to sign in
- `supabase/migrations/`: database schema and security rules (paste into Supabase SQL Editor)
- `supabase/email-templates.md`: email templates to paste into Supabase
- `supabase/snippets/make_me_advisor.sql`: turns your account into the advisor
- `.env.example`: every setting the app needs (real values go in Netlify)

## For developers
`cp .env.example .env.local`, fill it in, then run `npm install` and `npm run dev`.
