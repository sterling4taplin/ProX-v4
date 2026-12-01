import Link from "next/link";
import { firstName, requireProfile, type Profile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ButtonLink, Card, HeroPanel, Tag } from "@/components/ui";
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

      <Card>
        <h2 className="text-lg">This month&apos;s plan</h2>
        <p className="mt-1 text-muted">Focus areas and homework arrive in phase 3.</p>
      </Card>
      <Card>
        <h2 className="text-lg">Game stats</h2>
        <p className="mt-1 text-muted">Log games and see season averages in phase 4.</p>
      </Card>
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

  return (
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
  );
}

async function AthleteHome({ profile }: { profile: Profile }) {
  const supabase = await createClient();
  const { data: me } = await supabase.from("athletes").select("id").eq("user_id", profile.id).maybeSingle();
  return (
    <>
      {me ? (
        <Card>
          <h2 className="text-lg">My profile</h2>
          <p className="mt-1 text-muted">See your profile and update your goals.</p>
          <ButtonLink href={`/athletes/${me.id}`} variant="secondary" className="mt-3">
            Open my profile
          </ButtonLink>
        </Card>
      ) : null}
      <Card>
        <h2 className="text-lg">Your homework</h2>
        <p className="mt-1 text-muted">Once your advisor sets your plan, you&apos;ll log practice sessions here.</p>
      </Card>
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
