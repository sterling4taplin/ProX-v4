import Link from "next/link";
import { firstName, requireProfile, type Profile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ButtonLink, Card, HeroPanel, ProgressBar, Tag } from "@/components/ui";
import { loadMonthProgress } from "@/lib/plans";
import { currentMonth, isBehind, monthElapsed, monthLabel } from "@/lib/months";
import { ATHLETE_COLUMNS, isProfileComplete, sportName, type AthleteRow } from "@/lib/athletes";

const ROLE_LABEL = { parent: "Parent", athlete: "Athlete", advisor: "Advisor" } as const;

export default async function HomePage() {
  const profile = await requireProfile();

  return (
    <div className="space-y-4">
      <HeroPanel>
        <p className="text-sm font-semibold uppercase tracking-wide text-highlight">{ROLE_LABEL[profile.role]}</p>
        <h1 className="mt-1 text-3xl text-white">Welcome, {firstName(profile)}</h1>
        <p className="mt-2 text-white/80">
          {profile.role === "advisor"
            ? "Here's every ProX family at a glance."
            : "Your development plan, homework and progress will live here."}
        </p>
      </HeroPanel>

      {profile.role === "parent" ? <ParentHome profile={profile} /> : null}
      {profile.role === "athlete" ? <AthleteHome profile={profile} /> : null}
      {profile.role === "advisor" ? <AdvisorHome /> : null}
    </div>
  );
}

async function ParentHome({ profile }: { profile: Profile }) {
  const supabase = await createClient();
  const [{ data }, { data: sports }] = await Promise.all([
    supabase.from("athletes").select(ATHLETE_COLUMNS).eq("family_id", profile.family_id!).order("created_at"),
    supabase.from("athlete_sports").select("athlete_id, is_primary, position"),
  ]);
  const athletes = (data ?? []) as AthleteRow[];
  const sportsFor = (id: string) => (sports ?? []).filter((s) => s.athlete_id === id);
  const monthKey = currentMonth();
  const progress = await loadMonthProgress(athletes.map((a) => a.id), monthKey);

  return (
    <>
    <Card>
      <h2 className="text-lg">Your athletes</h2>
      {athletes.length > 0 ? (
        <ul className="mt-2 divide-y divide-line">
          {athletes.map((a) => (
            <li key={a.id}>
              <Link href={`/athletes/${a.id}`} className="flex min-h-tap items-center justify-between gap-2 py-2">
                <span className="font-medium">{a.name}</span>
                {isProfileComplete(a, sportsFor(a.id)) ? (
                  <Tag tone="success">Profile complete</Tag>
                ) : (
                  <Tag tone="warning">Finish profile</Tag>
                )}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-muted">Add your athlete to get started.</p>
      )}
      <ButtonLink href="/family" variant="secondary" className="mt-3">
        Manage family &amp; invites
      </ButtonLink>
    </Card>
    <HomeworkCard
      athletes={athletes.map((a) => ({ id: a.id, name: a.name }))}
      progress={progress}
      monthKey={monthKey}
    />
    <GamesCard athletes={athletes.map((a) => ({ id: a.id, name: a.name }))} canLog />
    </>
  );
}

/** This month's homework progress per athlete (families only see published plans). */
function HomeworkCard({
  athletes,
  progress,
  monthKey,
}: {
  athletes: { id: string; name: string }[];
  progress: Awaited<ReturnType<typeof loadMonthProgress>>;
  monthKey: string;
}) {
  if (athletes.length === 0) return null;
  return (
    <Card>
      <h2 className="text-lg">Homework · {monthLabel(monthKey)}</h2>
      <ul className="mt-2 divide-y divide-line">
        {athletes.map((a) => {
          const p = progress.get(a.id);
          return (
            <li key={a.id}>
              <Link href={`/athletes/${a.id}/plans/${monthKey}`} className="block min-h-tap py-3">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-medium">{a.name}</span>
                  <span className="text-sm text-muted">
                    {p ? `${p.done} of ${p.goal} sessions` : "No plan yet"}
                  </span>
                </div>
                {p && p.goal > 0 ? (
                  <div className="mt-2">
                    <ProgressBar done={p.done} goal={p.goal} label={`${a.name} homework progress`} />
                  </div>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

async function AthleteHome({ profile }: { profile: Profile }) {
  const supabase = await createClient();
  const { data: me } = await supabase.from("athletes").select("id").eq("user_id", profile.id).maybeSingle();
  const monthKey = currentMonth();
  const progress = me ? (await loadMonthProgress([me.id], monthKey)).get(me.id) : undefined;
  return (
    <>
      {me ? (
        <Card>
          <h2 className="text-lg">My homework · {monthLabel(monthKey)}</h2>
          {progress ? (
            <>
              <p className="mt-1 text-muted">
                {progress.done} of {progress.goal} sessions · {progress.minutes} minutes
              </p>
              {progress.goal > 0 ? (
                <div className="mt-2">
                  <ProgressBar done={progress.done} goal={progress.goal} label="My homework progress" />
                </div>
              ) : null}
            </>
          ) : (
            <p className="mt-1 text-muted">Your advisor hasn&apos;t published this month&apos;s plan yet.</p>
          )}
          <ButtonLink href={`/athletes/${me.id}/plans/${monthKey}`} className="mt-3">
            {progress ? "Open my plan & log practice" : "Open my plan"}
          </ButtonLink>
        </Card>
      ) : null}
      {me ? <GamesCard athletes={[{ id: me.id, name: "My" }]} canLog={false} /> : null}
      {me ? (
        <Card>
          <h2 className="text-lg">My profile</h2>
          <p className="mt-1 text-muted">See your profile and update your goals.</p>
          <ButtonLink href={`/athletes/${me.id}`} variant="secondary" className="mt-3">
            Open my profile
          </ButtonLink>
        </Card>
      ) : null}
    </>
  );
}

async function AdvisorHome() {
  const supabase = await createClient();
  const [{ data: families }, { data: parents }, { data: athleteData }, { data: budgets }, { data: sports }] = await Promise.all([
    supabase.from("families").select("id, name, created_at").order("created_at", { ascending: false }),
    supabase.from("profiles").select("family_id, full_name, email").eq("role", "parent"),
    supabase.from("athletes").select(ATHLETE_COLUMNS).order("created_at"),
    supabase.from("athlete_budgets").select("athlete_id, yearly_budget"),
    supabase.from("athlete_sports").select("athlete_id, sport, other_sport, position, is_primary"),
  ]);
  const sportsFor = (id: string) => (sports ?? []).filter((s) => s.athlete_id === id);
  const athletes = (athleteData ?? []) as AthleteRow[];
  const hasBudget = new Set((budgets ?? []).filter((b) => b.yearly_budget !== null).map((b) => b.athlete_id));
  const familyList = families ?? [];

  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <Card>
          <p className="text-sm text-muted">Families</p>
          <p className="font-heading text-3xl">{familyList.length}</p>
        </Card>
        <Card>
          <p className="text-sm text-muted">Athletes</p>
          <p className="font-heading text-3xl">{athletes.length}</p>
        </Card>
      </div>

      <HomeworkOverview athletes={athletes} />

      <h2 className="pt-2 text-xl">Families</h2>
      {familyList.length === 0 ? <p className="text-muted">No families yet.</p> : null}
      {familyList.map((f) => {
        const familyParents = (parents ?? []).filter((p) => p.family_id === f.id);
        const kids = athletes.filter((a) => a.family_id === f.id);
        return (
          <Card key={f.id}>
            <h3 className="text-lg">{f.name}</h3>
            <p className="text-sm text-muted">
              {familyParents.length
                ? familyParents.map((p) => p.full_name || p.email).join(", ")
                : "No parent account"}
            </p>
            {kids.length === 0 ? (
              <p className="mt-2 text-sm text-muted">No athletes added yet.</p>
            ) : (
              <ul className="mt-2 divide-y divide-line">
                {kids.map((a) => (
                  <li key={a.id}>
                    <Link href={`/athletes/${a.id}`} className="flex min-h-tap flex-wrap items-center justify-between gap-2 py-2">
                      <span>
                        <span className="font-medium">{a.name}</span>
                        {(() => {
                          const p = sportsFor(a.id).find((s) => s.is_primary);
                          return p ? <span className="ml-2 text-sm text-muted">{sportName(p)}</span> : null;
                        })()}
                      </span>
                      <span className="flex flex-wrap gap-1.5">
                        {isProfileComplete(a, sportsFor(a.id)) ? (
                          <Tag tone="success">Complete</Tag>
                        ) : (
                          <Tag tone="warning">Incomplete</Tag>
                        )}
                        {hasBudget.has(a.id) ? null : <Tag tone="muted">No budget yet</Tag>}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        );
      })}
    </>
  );
}

/** Advisor: who's behind on homework this month. */
async function HomeworkOverview({ athletes }: { athletes: AthleteRow[] }) {
  const monthKey = currentMonth();
  const progress = await loadMonthProgress(athletes.map((a) => a.id), monthKey);
  const elapsed = monthElapsed(monthKey);

  const rows = athletes.map((a) => {
    const p = progress.get(a.id);
    const state = !p ? "none" : p.status !== "published" ? "draft" : isBehind(p.done, p.goal, elapsed) ? "behind" : "ok";
    return { a, p, state };
  });
  const order = { behind: 0, none: 1, draft: 2, ok: 3 } as const;
  rows.sort((x, y) => order[x.state as keyof typeof order] - order[y.state as keyof typeof order]);
  if (rows.length === 0) return null;

  return (
    <Card>
      <h2 className="text-lg">Homework · {monthLabel(monthKey)}</h2>
      <p className="text-sm text-muted">&ldquo;Behind&rdquo; means well below the pace needed to hit the month&apos;s goal.</p>
      <ul className="mt-2 divide-y divide-line">
        {rows.map(({ a, p, state }) => (
          <li key={a.id}>
            <Link href={`/athletes/${a.id}/plans/${monthKey}`} className="block min-h-tap py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium">{a.name}</span>
                <span className="flex items-center gap-2">
                  {p && p.status === "published" ? (
                    <span className="text-sm text-muted">
                      {p.done}/{p.goal}
                    </span>
                  ) : null}
                  {state === "behind" ? <Tag tone="warning">Behind</Tag> : null}
                  {state === "none" ? <Tag tone="muted">No plan</Tag> : null}
                  {state === "draft" ? <Tag tone="muted">Draft</Tag> : null}
                  {state === "ok" ? <Tag tone="success">On track</Tag> : null}
                </span>
              </div>
              {p && p.status === "published" && p.goal > 0 ? (
                <div className="mt-2">
                  <ProgressBar done={p.done} goal={p.goal} label={`${a.name} homework progress`} />
                </div>
              ) : null}
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** Latest game per athlete, with a link to stats (and "Log a game" for parents). */
async function GamesCard({ athletes, canLog }: { athletes: { id: string; name: string }[]; canLog: boolean }) {
  if (athletes.length === 0) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("games")
    .select("athlete_id, date, opponent, result, team_score, opp_score, pts, sport_id")
    .in("athlete_id", athletes.map((a) => a.id))
    .order("date", { ascending: false });
  const latest = new Map<string, NonNullable<typeof data>[number]>();
  for (const g of data ?? []) if (!latest.has(g.athlete_id)) latest.set(g.athlete_id, g);
  const counts = new Map<string, number>();
  for (const g of data ?? []) counts.set(g.athlete_id, (counts.get(g.athlete_id) ?? 0) + 1);
  const solo = athletes.length === 1 && !canLog;

  return (
    <Card>
      <h2 className="text-lg">{solo ? "My game stats" : "Games"}</h2>
      <ul className="mt-1 divide-y divide-line">
        {athletes.map((a) => {
          const g = latest.get(a.id);
          return (
            <li key={a.id} className="py-2">
              <Link href={`/athletes/${a.id}/games`} className="block min-h-tap">
                {solo ? null : <p className="font-medium">{a.name}</p>}
                <p className="text-sm text-muted">
                  {g
                    ? `Last: vs ${g.opponent}${g.result ? ` (${g.result}${g.team_score !== null && g.opp_score !== null ? ` ${g.team_score}–${g.opp_score}` : ""})` : ""} · ${counts.get(a.id)} game${counts.get(a.id) === 1 ? "" : "s"} logged`
                    : "No games logged yet"}
                </p>
              </Link>
              {canLog ? (
                <ButtonLink href={`/athletes/${a.id}/games/new`} variant="secondary" className="mt-1">
                  + Log a game{athletes.length > 1 ? ` for ${a.name}` : ""}
                </ButtonLink>
              ) : null}
            </li>
          );
        })}
      </ul>
      {solo ? (
        <ButtonLink href={`/athletes/${athletes[0].id}/games`} variant="secondary" className="mt-2">
          See my stats
        </ButtonLink>
      ) : null}
    </Card>
  );
}
