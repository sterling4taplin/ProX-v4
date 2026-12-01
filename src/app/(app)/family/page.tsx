import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { loginEligibility } from "@/lib/age";
import { ATHLETE_COLUMNS, isProfileComplete, nextIntakeStep, type AthleteRow } from "@/lib/athletes";
import { ButtonLink, Card, PageTitle, Tag } from "@/components/ui";
import { AddAthleteForm, InviteForm } from "./forms";

export default async function FamilyPage() {
  const profile = await requireProfile();
  if (profile.role !== "parent") redirect("/home");

  const supabase = await createClient();
  const [{ data: athletes }, { data: logins }, { data: sports }] = await Promise.all([
    supabase
      .from("athletes")
      .select(ATHLETE_COLUMNS)
      .eq("family_id", profile.family_id!)
      .order("created_at"),
    // athlete profiles in this family (to show which email each login uses)
    supabase.from("profiles").select("id, email").eq("role", "athlete"),
    supabase.from("athlete_sports").select("athlete_id, is_primary, position"),
  ]);
  const sportsFor = (id: string) => (sports ?? []).filter((s) => s.athlete_id === id);
  const emailFor = new Map((logins ?? []).map((p) => [p.id, p.email]));

  return (
    <div className="space-y-4">
      <PageTitle sub="Add each athlete. Athletes 13 and older can get their own login.">Family</PageTitle>

      {((athletes ?? []) as AthleteRow[]).map((a) => {
        const eligibility = loginEligibility(a.birth_year);
        const next = nextIntakeStep(a.intake_step);
        return (
          <Card key={a.id}>
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-xl">{a.name}</h2>
              <span className="text-sm text-muted">Born {a.birth_year}</span>
            </div>
            <div className="mt-2 flex items-center gap-2">
              {isProfileComplete(a, sportsFor(a.id)) ? <Tag tone="success">Profile complete</Tag> : <Tag tone="warning">Profile incomplete</Tag>}
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {next ? (
                <ButtonLink href={`/athletes/${a.id}/intake/${next}`}>
                  {a.intake_step === 0 ? "Start profile" : "Continue profile"}
                </ButtonLink>
              ) : null}
              <ButtonLink href={`/athletes/${a.id}`} variant="secondary" className={next ? "" : "col-span-2"}>
                View profile
              </ButtonLink>
            </div>
            <div className="mt-3 border-t border-line pt-3">
              {a.user_id ? (
                <p className="text-sm text-muted">
                  Login: <span className="font-medium text-ink">{emailFor.get(a.user_id) ?? "set up"}</span>
                </p>
              ) : eligibility === "too_young" ? (
                <p className="text-sm text-muted">
                  Under 13, so no login of their own. You&apos;ll log homework, games and lessons for them.
                </p>
              ) : (
                <InviteForm athleteId={a.id} athleteName={a.name} needsConfirm={eligibility === "needs_confirm"} />
              )}
            </div>
          </Card>
        );
      })}

      <Card>
        <h2 className="mb-3 text-xl">Add an athlete</h2>
        <AddAthleteForm />
      </Card>
    </div>
  );
}
