import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { loginEligibility } from "@/lib/age";
import { Card, PageTitle } from "@/components/ui";
import { AddAthleteForm, InviteForm } from "./forms";

export default async function FamilyPage() {
  const profile = await requireProfile();
  if (profile.role !== "parent") redirect("/home");

  const supabase = await createClient();
  const [{ data: athletes }, { data: logins }] = await Promise.all([
    supabase
      .from("athletes")
      .select("id, name, birth_year, user_id")
      .eq("family_id", profile.family_id!)
      .order("created_at"),
    // athlete profiles in this family (to show which email each login uses)
    supabase.from("profiles").select("id, email").eq("role", "athlete"),
  ]);
  const emailFor = new Map((logins ?? []).map((p) => [p.id, p.email]));

  return (
    <div className="space-y-4">
      <PageTitle sub="Add each athlete. Athletes 13 and older can get their own login.">Family</PageTitle>

      {(athletes ?? []).map((a) => {
        const eligibility = loginEligibility(a.birth_year);
        return (
          <Card key={a.id}>
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-xl">{a.name}</h2>
              <span className="text-sm text-muted">Born {a.birth_year}</span>
            </div>
            <div className="mt-2">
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
