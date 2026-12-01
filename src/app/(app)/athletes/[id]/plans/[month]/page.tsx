import Link from "next/link";
import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { findPreviousPlan, loadPlan } from "@/lib/plans";
import { currentMonth, isMonthKey, monthLabel, shiftMonth } from "@/lib/months";
import { ButtonLink, Card, HeroPanel, Tag } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { copyPreviousPlan } from "@/app/(app)/plans/actions";
import { AssignmentBoard } from "./AssignmentBoard";

export default async function PlanPage({ params }: { params: Promise<{ id: string; month: string }> }) {
  const { id, month: monthKey } = await params;
  if (!isMonthKey(monthKey)) notFound();
  const profile = await requireProfile();

  const supabase = await createClient();
  const { data: athlete } = await supabase.from("athletes").select("id, name").eq("id", id).maybeSingle();
  if (!athlete) notFound();

  const { plan, assignments, sports, privateNotes } = await loadPlan(id, monthKey, profile.role);
  const isAdvisor = profile.role === "advisor";
  const isCurrent = monthKey === currentMonth();
  const canLog = monthKey <= currentMonth();
  const previous = isAdvisor && !plan ? await findPreviousPlan(id, monthKey) : null;

  const totalGoal = assignments.reduce((s, a) => s + a.sessions_goal, 0);
  const totalDone = assignments.reduce((s, a) => s + a.done, 0);
  const totalMinutes = assignments.reduce((s, a) => s + a.minutes, 0);

  return (
    <div className="space-y-4">
      <Link href={`/athletes/${id}`} className="inline-flex min-h-tap items-center text-sm font-medium text-accent">
        ← {athlete.name}&apos;s profile
      </Link>

      {/* Month switcher */}
      <nav className="flex items-center justify-between" aria-label="Choose month">
        <Link href={`/athletes/${id}/plans/${shiftMonth(monthKey, -1)}`} className="flex min-h-tap items-center px-2 font-semibold text-accent" aria-label="Previous month">
          ‹ Prev
        </Link>
        <span className="font-semibold">{monthLabel(monthKey)}{isCurrent ? " · this month" : ""}</span>
        <Link href={`/athletes/${id}/plans/${shiftMonth(monthKey, 1)}`} className="flex min-h-tap items-center px-2 font-semibold text-accent" aria-label="Next month">
          Next ›
        </Link>
      </nav>

      {!plan ? (
        <Card>
          <h1 className="text-2xl">No plan for {monthLabel(monthKey)}</h1>
          {isAdvisor ? (
            <div className="mt-3 space-y-2">
              <ButtonLink href={`/athletes/${id}/plans/${monthKey}/edit`}>Write a new plan</ButtonLink>
              {previous ? (
                <form action={copyPreviousPlan}>
                  <input type="hidden" name="athlete_id" value={id} />
                  <input type="hidden" name="month" value={monthKey} />
                  <input type="hidden" name="from_plan_id" value={previous.id} />
                  <SubmitButton variant="secondary" pendingText="Copying…">
                    Copy {monthLabel(previous.month.slice(0, 7))}&apos;s plan
                  </SubmitButton>
                </form>
              ) : null}
            </div>
          ) : (
            <p className="mt-1 text-muted">Your advisor hasn&apos;t published a plan for this month yet.</p>
          )}
        </Card>
      ) : (
        <>
          <HeroPanel>
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold uppercase tracking-wide text-highlight">{athlete.name}&apos;s plan</p>
              {isAdvisor ? (
                <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${plan.status === "published" ? "bg-highlight text-hero" : "bg-white/15 text-white"}`}>
                  {plan.status === "published" ? "Published" : "Draft"}
                </span>
              ) : null}
            </div>
            <h1 className="mt-1 text-3xl text-white">{monthLabel(monthKey)}</h1>
            {totalGoal > 0 ? (
              <p className="mt-2 text-white/85">
                {totalDone} of {totalGoal} sessions · {totalMinutes} minutes
              </p>
            ) : null}
            {plan.focus_areas.length ? (
              <ul className="mt-3 flex flex-wrap gap-2">
                {plan.focus_areas.map((f) => (
                  <li key={f} className="rounded-full bg-white/10 px-3 py-1 text-sm text-white">
                    {f}
                  </li>
                ))}
              </ul>
            ) : null}
          </HeroPanel>

          {isAdvisor ? (
            <ButtonLink href={`/athletes/${id}/plans/${monthKey}/edit`} variant="secondary">
              Edit plan
            </ButtonLink>
          ) : null}

          {plan.notes ? (
            <Card>
              <h2 className="text-lg">From your advisor</h2>
              <p className="mt-1 whitespace-pre-line">{plan.notes}</p>
            </Card>
          ) : null}

          {isAdvisor && privateNotes ? (
            <Card>
              <div className="flex items-center gap-2">
                <h2 className="text-lg">Private notes</h2>
                <Tag tone="muted">Only you</Tag>
              </div>
              <p className="mt-1 whitespace-pre-line">{privateNotes}</p>
            </Card>
          ) : null}

          <h2 className="pt-1 text-xl">Homework</h2>
          {assignments.length === 0 ? (
            <p className="text-muted">No homework in this plan yet.</p>
          ) : (
            <AssignmentBoard
              athleteId={id}
              monthKey={monthKey}
              assignments={assignments}
              sports={sports}
              viewer={profile.role === "parent" || profile.role === "athlete" ? { id: profile.id, role: profile.role } : null}
              canLog={canLog}
            />
          )}
        </>
      )}
    </div>
  );
}
