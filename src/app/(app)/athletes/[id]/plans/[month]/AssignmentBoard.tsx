"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { deleteSession, logSession } from "@/app/(app)/plans/actions";
import { sportName, type AthleteSport } from "@/lib/athletes";
import { shortDate, todayInAppZone } from "@/lib/months";
import type { AssignmentWithProgress } from "@/lib/plans";
import { Field, Notice, Tag } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";

type Props = {
  athleteId: string;
  monthKey: string;
  assignments: AssignmentWithProgress[];
  sports: AthleteSport[];
  /** null = read-only (advisor) */
  viewer: { id: string; role: "parent" | "athlete" } | null;
  /** logging only makes sense for the current or a past month */
  canLog: boolean;
};

export function AssignmentBoard({ athleteId, monthKey, assignments, sports, viewer, canLog }: Props) {
  const [filter, setFilter] = useState<string>("all"); // "all" | "general" | sport id

  // Only offer filters for sports actually used in this plan.
  const usedSportIds = new Set(assignments.map((a) => a.sport_id).filter(Boolean));
  const hasGeneral = assignments.some((a) => !a.sport_id);
  const chips = [
    { key: "all", label: "All" },
    ...sports.filter((s) => usedSportIds.has(s.id)).map((s) => ({ key: s.id, label: sportName(s) })),
    ...(hasGeneral && usedSportIds.size > 0 ? [{ key: "general", label: "General" }] : []),
  ];
  const visible = assignments.filter((a) =>
    filter === "all" ? true : filter === "general" ? !a.sport_id : a.sport_id === filter,
  );

  return (
    <div className="space-y-3">
      {chips.length > 2 ? (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by sport">
          {chips.map((c) => (
            <button
              key={c.key}
              type="button"
              onClick={() => setFilter(c.key)}
              aria-pressed={filter === c.key}
              className={`min-h-tap rounded-full border px-4 text-sm font-semibold ${
                filter === c.key ? "border-accent bg-accent text-white" : "border-line bg-card text-ink"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      ) : null}

      {visible.map((a) => (
        <AssignmentCard
          key={a.id}
          a={a}
          sportLabel={a.sport_id ? sportName(sports.find((s) => s.id === a.sport_id) ?? { sport: "", other_sport: null }) : "General"}
          athleteId={athleteId}
          monthKey={monthKey}
          viewer={viewer}
          canLog={canLog}
        />
      ))}
      {visible.length === 0 ? <p className="text-muted">No homework for this sport.</p> : null}
    </div>
  );
}

function AssignmentCard({
  a,
  sportLabel,
  athleteId,
  monthKey,
  viewer,
  canLog,
}: {
  a: AssignmentWithProgress;
  sportLabel: string;
  athleteId: string;
  monthKey: string;
  viewer: Props["viewer"];
  canLog: boolean;
}) {
  const [open, setOpen] = useState(false);
  const pct = a.sessions_goal > 0 ? Math.min(100, Math.round((a.done / a.sessions_goal) * 100)) : 0;
  const reached = a.sessions_goal > 0 && a.done >= a.sessions_goal;

  return (
    <section className="rounded-2xl border border-line bg-card p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-lg">{a.title}</h3>
          {a.target ? <p className="text-sm text-muted">{a.target}</p> : null}
        </div>
        <Tag tone="muted">{sportLabel}</Tag>
      </div>

      {a.sessions_goal > 0 ? (
        <div className="mt-3">
          <div className="flex items-baseline justify-between text-sm">
            <span className="font-semibold">
              {a.done} of {a.sessions_goal} sessions
            </span>
            <span className="text-muted">{a.minutes} min total</span>
          </div>
          <div
            className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-line"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={a.sessions_goal}
            aria-valuenow={a.done}
            aria-label={`${a.title} progress`}
          >
            <div className={`h-full rounded-full ${reached ? "bg-success" : "bg-accent"}`} style={{ width: `${pct}%` }} />
          </div>
          {reached ? <p className="mt-1 text-sm font-semibold text-success">Goal reached!</p> : null}
        </div>
      ) : (
        <p className="mt-2 text-sm text-muted">
          {a.done} sessions · {a.minutes} min total
        </p>
      )}

      {viewer && canLog ? (
        open ? (
          <LogSessionForm
            assignmentId={a.id}
            athleteId={athleteId}
            monthKey={monthKey}
            onDone={() => setOpen(false)}
          />
        ) : (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="mt-3 min-h-tap w-full rounded-xl bg-accent font-semibold text-white"
          >
            + Log a session
          </button>
        )
      ) : null}

      {a.sessions.length ? (
        <details className="mt-3">
          <summary className="flex min-h-tap cursor-pointer items-center text-sm font-semibold text-accent">
            Sessions ({a.sessions.length})
          </summary>
          <ul className="divide-y divide-line">
            {a.sessions.map((s) => {
              const canDelete =
                viewer && (viewer.role === "parent" || (viewer.role === "athlete" && s.logged_by === viewer.id));
              return (
                <li key={s.id} className="flex items-start justify-between gap-2 py-2">
                  <div>
                    <p className="text-sm font-medium">
                      {shortDate(s.date)} · {s.minutes} min
                    </p>
                    {s.note ? <p className="text-sm text-muted">{s.note}</p> : null}
                  </div>
                  {canDelete ? (
                    <form action={deleteSession}>
                      <input type="hidden" name="session_id" value={s.id} />
                      <input type="hidden" name="athlete_id" value={athleteId} />
                      <input type="hidden" name="month" value={monthKey} />
                      <button type="submit" className="min-h-tap px-2 text-sm font-medium text-danger">
                        Delete
                      </button>
                    </form>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </details>
      ) : null}
    </section>
  );
}

function LogSessionForm({
  assignmentId,
  athleteId,
  monthKey,
  onDone,
}: {
  assignmentId: string;
  athleteId: string;
  monthKey: string;
  onDone: () => void;
}) {
  const [state, action] = useActionState(logSession, undefined);
  const formRef = useRef<HTMLFormElement>(null);
  const today = todayInAppZone();

  useEffect(() => {
    if (state?.success) {
      formRef.current?.reset();
      const t = setTimeout(onDone, 1500);
      return () => clearTimeout(t);
    }
  }, [state, onDone]);

  return (
    <form ref={formRef} action={action} className="mt-3 space-y-3 rounded-xl border border-line p-3">
      <input type="hidden" name="assignment_id" value={assignmentId} />
      <input type="hidden" name="athlete_id" value={athleteId} />
      <input type="hidden" name="month" value={monthKey} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Date" name="date" type="date" defaultValue={today} max={today} required />
        <Field label="Minutes" name="minutes" type="number" inputMode="numeric" min={1} max={600} placeholder="e.g. 30" required />
      </div>
      <Field label="Note (optional)" name="note" placeholder="How did it go?" autoComplete="off" />
      {state?.error ? <Notice tone="error">{state.error}</Notice> : null}
      {state?.success ? <Notice tone="success">{state.success}</Notice> : null}
      <SubmitButton pendingText="Saving…">Save session</SubmitButton>
      <button type="button" onClick={onDone} className="min-h-tap w-full text-sm font-semibold text-muted">
        Cancel
      </button>
    </form>
  );
}
