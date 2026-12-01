import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { requireProfile } from "@/lib/auth";
import { loadAthleteProfile } from "@/lib/profile-data";
import {
  formatHeight,
  formatMoney,
  isProfileComplete,
  nextIntakeStep,
  sportName,
  sportPositionLabel,
  teamTypeLabel,
} from "@/lib/athletes";
import { ButtonLink, Card, HeroPanel, Notice, Tag } from "@/components/ui";
import { MyGoalsForm } from "./GoalsForm";
import { currentMonth, monthLabel } from "@/lib/months";

export default async function AthleteProfilePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ done?: string }>;
}) {
  const [{ id }, { done }] = await Promise.all([params, searchParams]);
  const profile = await requireProfile();
  const data = await loadAthleteProfile(id, profile.role);
  if (!data) notFound();

  const { athlete, sports, teams, trainers, money } = data;
  const isParent = profile.role === "parent";
  const isSelf = profile.role === "athlete" && athlete.user_id === profile.id;
  const complete = isProfileComplete(athlete, sports);
  const primary = sports.find((s) => s.is_primary);
  const sportLabelFor = (sportId: string | null) => {
    const s = sports.find((x) => x.id === sportId);
    return s ? sportName(s) : null;
  };
  const next = nextIntakeStep(athlete.intake_step);
  const edit = (step: number) => (isParent ? `/athletes/${id}/intake/${step}?from=profile` : null);

  const back =
    profile.role === "advisor" ? { href: "/home", label: "All families" } : isParent ? { href: "/family", label: "Family" } : null;

  return (
    <div className="space-y-4">
      {back ? (
        <Link href={back.href} className="inline-flex min-h-tap items-center text-sm font-medium text-accent">
          ← {back.label}
        </Link>
      ) : null}

      <HeroPanel>
        <p className="text-sm font-semibold uppercase tracking-wide text-highlight">
          {isSelf ? "My profile" : "Athlete profile"}
        </p>
        <h1 className="mt-1 text-3xl text-white">{athlete.name}</h1>
        <p className="mt-2 text-white/80">
          {[
            primary ? [sportName(primary), sportPositionLabel(primary)].filter(Boolean).join(" · ") : null,
            formatHeight(athlete.height_inches),
            athlete.grad_year ? `Class of ${athlete.grad_year}` : null,
          ]
            .filter(Boolean)
            .join(" · ") || `Born ${athlete.birth_year}`}
        </p>
      </HeroPanel>

      {done ? <Notice tone="success">Profile saved. Your advisor can now see it.</Notice> : null}

      {!isSelf ? (
        <div className="flex flex-wrap items-center gap-2">
          {complete ? <Tag tone="success">Profile complete</Tag> : <Tag tone="warning">Profile incomplete</Tag>}
          {money && money.yearly_budget === null ? <Tag tone="muted">No budget yet</Tag> : null}
        </div>
      ) : null}

      {isParent && next ? (
        <Card>
          <h2 className="text-lg">Finish {athlete.name}&apos;s profile</h2>
          <p className="mt-1 text-muted">
            {athlete.intake_step === 0 ? "It takes about 3 minutes." : `You're on step ${next} of 4.`}
          </p>
          <ButtonLink href={`/athletes/${id}/intake/${next}`} className="mt-3">
            {athlete.intake_step === 0 ? "Start profile" : "Continue"}
          </ButtonLink>
        </Card>
      ) : null}

      <Card>
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-xl">Monthly plan</h2>
            <p className="text-sm text-muted">{monthLabel(currentMonth())}: focus areas and homework</p>
          </div>
        </div>
        <ButtonLink href={`/athletes/${id}/plans/${currentMonth()}`} variant="secondary" className="mt-3">
          {profile.role === "advisor" ? "Open plan" : isSelf ? "Open my plan" : "Open plan & log practice"}
        </ButtonLink>
      </Card>

      <Card>
        <h2 className="text-xl">Game stats</h2>
        <p className="text-sm text-muted">Season averages and every game logged</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <ButtonLink href={`/athletes/${id}/games`} variant="secondary" className={isParent ? "" : "col-span-2"}>
            {isSelf ? "See my stats" : "See stats"}
          </ButtonLink>
          {isParent ? <ButtonLink href={`/athletes/${id}/games/new`}>+ Log a game</ButtonLink> : null}
        </div>
      </Card>

      <Section title="Sports & basics" editHref={edit(1)}>
        {sports.length === 0 ? (
          <p className="py-2 text-muted">No sports added yet.</p>
        ) : (
          sports.map((s) => (
            <div key={s.id} className="flex items-baseline justify-between gap-2 border-t border-line py-2 first:border-t-0">
              <span className="font-medium">
                {sportName(s)}
                {s.is_primary ? <span className="ml-2 align-middle"><Tag tone="muted">Primary</Tag></span> : null}
              </span>
              <span className="text-right text-muted">{sportPositionLabel(s) ?? "—"}</span>
            </div>
          ))
        )}
        <Row label="Height" value={formatHeight(athlete.height_inches)} />
        <Row label="Graduation year" value={athlete.grad_year?.toString() ?? null} />
        <Row label="Born" value={athlete.birth_year.toString()} />
      </Section>

      <Section title="School & teams" editHref={edit(2)}>
        <Row label="School" value={athlete.school} />
        {teams.length === 0 ? (
          <p className="py-2 text-muted">No teams added.</p>
        ) : (
          teams.map((t) => (
            <div key={t.id} className="border-t border-line py-2 first:border-t-0">
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-medium">{t.name}</span>
                <span className="text-sm text-muted">
                  {[sports.length > 1 ? sportLabelFor(t.sport_id) : null, teamTypeLabel(t.type)].filter(Boolean).join(" · ")}
                </span>
              </div>
              {money ? (
                <p className="text-sm text-muted">
                  Season: {formatMoney(t.season_cost) ?? "—"} · Extras: {formatMoney(t.extra_costs) ?? "—"}
                </p>
              ) : null}
            </div>
          ))
        )}
      </Section>

      <Section title="Training & goals" editHref={edit(3)}>
        {trainers.length === 0 ? (
          <p className="py-2 text-muted">No trainers added.</p>
        ) : (
          trainers.map((t) => (
            <div key={t.id} className="border-t border-line py-2 first:border-t-0">
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-medium">{t.name}</span>
                <span className="text-sm text-muted">
                  {[
                    sports.length > 1 ? (sportLabelFor(t.sport_id) ?? "All sports") : null,
                    t.sessions_per_month !== null ? `${t.sessions_per_month}× / month` : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </div>
              {money ? <p className="text-sm text-muted">Per session: {formatMoney(t.cost_per_session) ?? "—"}</p> : null}
            </div>
          ))
        )}
        <div className="mt-2 border-t border-line pt-3">
          <p className="text-sm font-medium text-muted">Goals</p>
          {isSelf ? (
            <MyGoalsForm athleteId={athlete.id} goals={athlete.goals ?? ""} />
          ) : (
            <p className="mt-1 whitespace-pre-line">{athlete.goals || <span className="text-muted">Not added yet.</span>}</p>
          )}
        </div>
      </Section>

      <Section title={money ? "Budget & health" : "Health"} editHref={edit(4)}>
        {money ? <Row label="Yearly budget" value={formatMoney(money.yearly_budget)} empty="Not set" /> : null}
        <div className="py-2">
          <p className="text-sm font-medium text-muted">Past injuries</p>
          <p className="mt-1 whitespace-pre-line">{athlete.past_injuries || <span className="text-muted">None recorded.</span>}</p>
        </div>
      </Section>
    </div>
  );
}

function Section({ title, editHref, children }: { title: string; editHref: string | null; children: ReactNode }) {
  return (
    <Card>
      <div className="mb-1 flex items-center justify-between">
        <h2 className="text-xl">{title}</h2>
        {editHref ? (
          <Link href={editHref} className="flex min-h-tap items-center px-2 text-sm font-semibold text-accent">
            Edit
          </Link>
        ) : null}
      </div>
      {children}
    </Card>
  );
}

function Row({ label, value, empty = "—" }: { label: string; value: string | null; empty?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-t border-line py-2 first:border-t-0">
      <span className="text-muted">{label}</span>
      <span className="text-right font-medium">{value ?? <span className="font-normal text-muted">{empty}</span>}</span>
    </div>
  );
}
