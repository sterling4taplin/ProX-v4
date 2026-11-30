import Link from "next/link";
import { firstName, requireProfile, type Profile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ButtonLink, Card, HeroPanel } from "@/components/ui";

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
      {profile.role === "athlete" ? <AthleteHome /> : null}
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
  const { data: athletes } = await supabase
    .from("athletes")
    .select("id, name, user_id")
    .eq("family_id", profile.family_id!)
    .order("created_at");

  return (
    <Card>
      <h2 className="text-lg">Your athletes</h2>
      {athletes && athletes.length > 0 ? (
        <ul className="mt-2 divide-y divide-line">
          {athletes.map((a) => (
            <li key={a.id} className="flex min-h-tap items-center justify-between py-2">
              <span className="font-medium">{a.name}</span>
              <span className="text-sm text-muted">{a.user_id ? "Has login" : "No login"}</span>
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

function AthleteHome() {
  return (
    <Card>
      <h2 className="text-lg">Your homework</h2>
      <p className="mt-1 text-muted">
        Once your advisor sets your plan, you&apos;ll log practice sessions here.
      </p>
    </Card>
  );
}

async function AdvisorHome() {
  const supabase = await createClient();
  const [{ count: families }, { count: athletes }] = await Promise.all([
    supabase.from("families").select("id", { count: "exact", head: true }),
    supabase.from("athletes").select("id", { count: "exact", head: true }),
  ]);
  return (
    <div className="grid grid-cols-2 gap-3">
      <Card>
        <p className="text-sm text-muted">Families</p>
        <p className="font-heading text-3xl">{families ?? 0}</p>
      </Card>
      <Card>
        <p className="text-sm text-muted">Athletes</p>
        <p className="font-heading text-3xl">{athletes ?? 0}</p>
      </Card>
      <p className="col-span-2 text-sm text-muted">
        Family list and tools arrive with phase 2.{" "}
        <Link href="/guide" className="font-medium text-accent">Spending guide →</Link>
      </p>
    </div>
  );
}
