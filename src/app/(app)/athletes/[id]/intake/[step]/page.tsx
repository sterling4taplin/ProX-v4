import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { loadAthleteProfile } from "@/lib/profile-data";
import { INTAKE_STEPS } from "@/lib/athletes";
import { BasicsForm, BudgetHealthForm, SchoolTeamsForm, TrainersGoalsForm } from "../forms";

export default async function IntakeStepPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; step: string }>;
  searchParams: Promise<{ from?: string }>;
}) {
  const [{ id, step: stepParam }, { from }] = await Promise.all([params, searchParams]);
  const profile = await requireProfile();
  if (profile.role !== "parent") redirect(`/athletes/${id}`);

  const step = Number(stepParam);
  const meta = INTAKE_STEPS.find((s) => s.step === step);
  if (!meta) notFound();

  const data = await loadAthleteProfile(id, profile.role);
  if (!data) notFound();
  const { athlete, sports, teams, trainers, money } = data;
  const fromProfile = from === "profile";

  return (
    <div className="space-y-4">
      <div>
        <Link
          href={fromProfile || step === 1 ? `/athletes/${id}` : `/athletes/${id}/intake/${step - 1}${fromProfile ? "?from=profile" : ""}`}
          className="inline-flex min-h-tap items-center text-sm font-medium text-accent"
        >
          ← {fromProfile || step === 1 ? `${athlete.name}'s profile` : "Back"}
        </Link>

        {fromProfile ? null : (
          <div className="mt-1">
            <p className="text-sm font-medium text-muted">
              Step {step} of {INTAKE_STEPS.length}
            </p>
            <div
              className="mt-2 flex gap-1.5"
              role="progressbar"
              aria-valuemin={1}
              aria-valuemax={INTAKE_STEPS.length}
              aria-valuenow={step}
              aria-label="Profile progress"
            >
              {INTAKE_STEPS.map((s) => (
                <span key={s.step} className={`h-1.5 flex-1 rounded-full ${s.step <= step ? "bg-accent" : "bg-line"}`} />
              ))}
            </div>
          </div>
        )}

        <h1 className="mt-4 text-3xl">{meta.title}</h1>
        <p className="mt-1 text-muted">
          {athlete.name} · {meta.blurb}
        </p>
      </div>

      <section className="rounded-2xl border border-line bg-card p-4">
        {step === 1 ? <BasicsForm athlete={athlete} sports={sports} fromProfile={fromProfile} /> : null}
        {step === 2 ? <SchoolTeamsForm athlete={athlete} sports={sports} teams={teams} fromProfile={fromProfile} /> : null}
        {step === 3 ? <TrainersGoalsForm athlete={athlete} sports={sports} trainers={trainers} fromProfile={fromProfile} /> : null}
        {step === 4 ? (
          <BudgetHealthForm athlete={athlete} budget={money?.yearly_budget ?? null} fromProfile={fromProfile} />
        ) : null}
      </section>
    </div>
  );
}
