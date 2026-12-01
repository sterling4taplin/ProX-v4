"use client";

import { useActionState, useState } from "react";
import { savePlan } from "@/app/(app)/plans/actions";
import { sportName, type AthleteSport } from "@/lib/athletes";
import type { AssignmentWithProgress, Plan } from "@/lib/plans";
import { Button, Field, Notice, SelectField, TextAreaField } from "@/components/ui";

type Draft = { key: number; id?: string; title: string; target: string; sessions_goal: string; sport_id: string; done: number };

export function PlanEditor({
  athleteId,
  monthKey,
  plan,
  assignments,
  sports,
  privateNotes,
}: {
  athleteId: string;
  monthKey: string;
  plan: Plan | null;
  assignments: AssignmentWithProgress[];
  sports: AthleteSport[];
  privateNotes: string | null;
}) {
  const [state, action, pending] = useActionState(savePlan, undefined);
  const [focus, setFocus] = useState<string[]>(plan?.focus_areas.length ? plan.focus_areas : [""]);
  const [rows, setRows] = useState<Draft[]>(() =>
    assignments.length
      ? assignments.map((a, i) => ({
          key: i,
          id: a.id,
          title: a.title,
          target: a.target ?? "",
          sessions_goal: String(a.sessions_goal),
          sport_id: a.sport_id ?? "",
          done: a.done,
        }))
      : [{ key: 0, title: "", target: "", sessions_goal: "8", sport_id: sports.find((s) => s.is_primary)?.id ?? "", done: 0 }],
  );
  const [nextKey, setNextKey] = useState(Math.max(assignments.length, 1));
  const published = plan?.status === "published";

  const update = (key: number, patch: Partial<Draft>) =>
    setRows((r) => r.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  const remove = (row: Draft) => {
    if (row.done > 0 && !window.confirm(`"${row.title}" has ${row.done} logged session(s). Delete it and its sessions?`)) return;
    setRows((r) => r.filter((x) => x.key !== row.key));
  };

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="athlete_id" value={athleteId} />
      <input type="hidden" name="month" value={monthKey} />
      <input type="hidden" name="focus_areas" value={JSON.stringify(focus)} />
      <input type="hidden" name="assignments" value={JSON.stringify(rows)} />

      <section className="space-y-3 rounded-2xl border border-line bg-card p-4">
        <div>
          <h2 className="text-xl">Focus areas</h2>
          <p className="text-sm text-muted">The 1–3 big things this month. Families see these at the top.</p>
        </div>
        {focus.map((f, i) => (
          <div key={i} className="flex items-end gap-2">
            <div className="flex-1">
              <Field
                label={`Focus ${i + 1}`}
                value={f}
                onChange={(e) => setFocus((list) => list.map((x, j) => (j === i ? e.target.value : x)))}
                placeholder="e.g. Left-hand finishing"
              />
            </div>
            {focus.length > 1 ? (
              <button
                type="button"
                onClick={() => setFocus((list) => list.filter((_, j) => j !== i))}
                className="min-h-tap px-2 text-sm font-medium text-danger"
                aria-label={`Remove focus ${i + 1}`}
              >
                Remove
              </button>
            ) : null}
          </div>
        ))}
        <button
          type="button"
          onClick={() => setFocus((list) => [...list, ""])}
          className="min-h-tap w-full rounded-xl border border-dashed border-line font-semibold text-accent"
        >
          + Add a focus area
        </button>
      </section>

      <section className="space-y-3 rounded-2xl border border-line bg-card p-4">
        <h2 className="text-xl">Homework</h2>
        {rows.map((row, i) => (
          <div key={row.key} className="space-y-3 rounded-xl border border-line p-3">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-muted">
                Assignment {i + 1}
                {row.done ? ` · ${row.done} logged` : ""}
              </p>
              <button type="button" onClick={() => remove(row)} className="min-h-tap px-2 text-sm font-medium text-danger">
                Remove
              </button>
            </div>
            <Field label="Title" value={row.title} onChange={(e) => update(row.key, { title: e.target.value })} placeholder="e.g. Form shooting" />
            <Field
              label="Target (optional)"
              value={row.target}
              onChange={(e) => update(row.key, { target: e.target.value })}
              placeholder="e.g. 100 makes from 5 spots, 20 min"
            />
            <div className="grid grid-cols-2 gap-3">
              <Field
                label="Sessions goal"
                inputMode="numeric"
                value={row.sessions_goal}
                onChange={(e) => update(row.key, { sessions_goal: e.target.value })}
              />
              <SelectField label="Sport" value={row.sport_id} onChange={(e) => update(row.key, { sport_id: e.target.value })}>
                <option value="">General</option>
                {sports.map((s) => (
                  <option key={s.id} value={s.id}>
                    {sportName(s)}
                  </option>
                ))}
              </SelectField>
            </div>
          </div>
        ))}
        <button
          type="button"
          onClick={() => {
            setRows((r) => [...r, { key: nextKey, title: "", target: "", sessions_goal: "8", sport_id: "", done: 0 }]);
            setNextKey((k) => k + 1);
          }}
          className="min-h-tap w-full rounded-xl border border-dashed border-line font-semibold text-accent"
        >
          + Add an assignment
        </button>
      </section>

      <section className="space-y-3 rounded-2xl border border-line bg-card p-4">
        <TextAreaField
          label="Note to the family"
          name="notes"
          defaultValue={plan?.notes ?? ""}
          placeholder="Encouragement, context, what to watch for…"
          hint="Shown on the plan once it's published."
        />
        <TextAreaField
          label="Private notes (only you)"
          name="private_notes"
          defaultValue={privateNotes ?? ""}
          placeholder="Your own thinking. Families never see this."
        />
      </section>

      {state?.error ? <Notice tone="error">{state.error}</Notice> : null}

      <div className="space-y-2">
        <Button type="submit" name="intent" value="publish" disabled={pending}>
          {published ? "Save & keep published" : "Publish to family"}
        </Button>
        <Button type="submit" name="intent" value="save" variant="secondary" disabled={pending}>
          {published ? "Save (stays published)" : "Save draft"}
        </Button>
        {published ? (
          <Button type="submit" name="intent" value="unpublish" variant="secondary" disabled={pending}>
            Unpublish (hide from family)
          </Button>
        ) : null}
      </div>
    </form>
  );
}
