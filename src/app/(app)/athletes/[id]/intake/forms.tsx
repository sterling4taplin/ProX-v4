"use client";

import { useActionState, useState } from "react";
import { saveBasics, saveBudgetHealth, saveSchoolTeams, saveTrainersGoals } from "../../actions";
import { POSITIONS, TEAM_TYPES, gradYearOptions, type AthleteRow } from "@/lib/athletes";
import type { Team, Trainer } from "@/lib/profile-data";
import { Field, Notice, SelectField, TextAreaField } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";

function Hidden({ athleteId, fromProfile }: { athleteId: string; fromProfile: boolean }) {
  return (
    <>
      <input type="hidden" name="athlete_id" value={athleteId} />
      {fromProfile ? <input type="hidden" name="from" value="profile" /> : null}
    </>
  );
}

const saveLabel = (fromProfile: boolean, last = false) =>
  fromProfile ? "Save changes" : last ? "Save and finish" : "Save and continue";

// ---------------------------------------------------------------- Screen 1
export function BasicsForm({ athlete, fromProfile }: { athlete: AthleteRow; fromProfile: boolean }) {
  const [state, action] = useActionState(saveBasics, undefined);
  const h = athlete.height_inches;
  return (
    <form action={action} className="space-y-4">
      <Hidden athleteId={athlete.id} fromProfile={fromProfile} />
      <SelectField label="Main position" name="position" defaultValue={athlete.position ?? ""} required>
        <option value="" disabled>
          Choose…
        </option>
        {POSITIONS.map((p) => (
          <option key={p.value} value={p.value}>
            {p.label}
          </option>
        ))}
      </SelectField>

      <fieldset>
        <legend className="mb-1 text-sm font-medium text-ink">Height</legend>
        <div className="grid grid-cols-2 gap-3">
          <SelectField label="Feet" name="height_feet" defaultValue={h ? String(Math.floor(h / 12)) : ""} required>
            <option value="" disabled>
              ft
            </option>
            {[3, 4, 5, 6, 7].map((f) => (
              <option key={f} value={f}>
                {f} ft
              </option>
            ))}
          </SelectField>
          <SelectField label="Inches" name="height_inches" defaultValue={h ? String(h % 12) : ""} required>
            <option value="" disabled>
              in
            </option>
            {Array.from({ length: 12 }, (_, i) => (
              <option key={i} value={i}>
                {i} in
              </option>
            ))}
          </SelectField>
        </div>
      </fieldset>

      <SelectField label="High school graduation year" name="grad_year" defaultValue={athlete.grad_year ?? ""} required>
        <option value="" disabled>
          Choose…
        </option>
        {gradYearOptions().map((y) => (
          <option key={y} value={y}>
            {y}
          </option>
        ))}
      </SelectField>

      {state?.error ? <Notice tone="error">{state.error}</Notice> : null}
      <SubmitButton pendingText="Saving…">{saveLabel(fromProfile)}</SubmitButton>
    </form>
  );
}

// ---------------------------------------------------------------- Screen 2
type TeamDraft = { key: number; name: string; type: string; season_cost: string; extra_costs: string };

export function SchoolTeamsForm({
  athlete,
  teams,
  fromProfile,
}: {
  athlete: AthleteRow;
  teams: Team[];
  fromProfile: boolean;
}) {
  const [state, action] = useActionState(saveSchoolTeams, undefined);
  const [rows, setRows] = useState<TeamDraft[]>(() =>
    teams.map((t, i) => ({
      key: i,
      name: t.name,
      type: t.type,
      season_cost: t.season_cost?.toString() ?? "",
      extra_costs: t.extra_costs?.toString() ?? "",
    })),
  );
  const [nextKey, setNextKey] = useState(teams.length);

  const update = (key: number, patch: Partial<TeamDraft>) =>
    setRows((r) => r.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  const add = () => {
    setRows((r) => [...r, { key: nextKey, name: "", type: "school", season_cost: "", extra_costs: "" }]);
    setNextKey((k) => k + 1);
  };

  return (
    <form action={action} className="space-y-4">
      <Hidden athleteId={athlete.id} fromProfile={fromProfile} />
      <input type="hidden" name="teams" value={JSON.stringify(rows)} />
      <Field label="School" name="school" defaultValue={athlete.school ?? ""} autoComplete="off" required />

      <div>
        <h2 className="text-lg">Teams</h2>
        <p className="text-sm text-muted">Add every team they play on this year. Costs are optional and only parents see them.</p>
      </div>

      {rows.map((row, i) => (
        <div key={row.key} className="space-y-3 rounded-xl border border-line p-3">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-muted">Team {i + 1}</p>
            <button
              type="button"
              onClick={() => setRows((r) => r.filter((x) => x.key !== row.key))}
              className="min-h-tap px-2 text-sm font-medium text-danger"
            >
              Remove
            </button>
          </div>
          <Field label="Team name" value={row.name} onChange={(e) => update(row.key, { name: e.target.value })} placeholder="e.g. Lincoln HS JV" />
          <SelectField label="Type" value={row.type} onChange={(e) => update(row.key, { type: e.target.value })}>
            {TEAM_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </SelectField>
          <div className="grid grid-cols-2 gap-3">
            <Field
              label="Season cost ($)"
              inputMode="numeric"
              value={row.season_cost}
              onChange={(e) => update(row.key, { season_cost: e.target.value })}
              placeholder="Optional"
            />
            <Field
              label="Extra costs ($)"
              inputMode="numeric"
              value={row.extra_costs}
              onChange={(e) => update(row.key, { extra_costs: e.target.value })}
              placeholder="Optional"
              hint="Tournaments, travel, gear"
            />
          </div>
        </div>
      ))}

      <button
        type="button"
        onClick={add}
        className="min-h-tap w-full rounded-xl border border-dashed border-line font-semibold text-accent"
      >
        + Add a team
      </button>

      {state?.error ? <Notice tone="error">{state.error}</Notice> : null}
      <SubmitButton pendingText="Saving…">{saveLabel(fromProfile)}</SubmitButton>
    </form>
  );
}

// ---------------------------------------------------------------- Screen 3
type TrainerDraft = { key: number; name: string; sessions_per_month: string; cost_per_session: string };

export function TrainersGoalsForm({
  athlete,
  trainers,
  fromProfile,
}: {
  athlete: AthleteRow;
  trainers: Trainer[];
  fromProfile: boolean;
}) {
  const [state, action] = useActionState(saveTrainersGoals, undefined);
  const [rows, setRows] = useState<TrainerDraft[]>(() =>
    trainers.map((t, i) => ({
      key: i,
      name: t.name,
      sessions_per_month: t.sessions_per_month?.toString() ?? "",
      cost_per_session: t.cost_per_session?.toString() ?? "",
    })),
  );
  const [nextKey, setNextKey] = useState(trainers.length);

  const update = (key: number, patch: Partial<TrainerDraft>) =>
    setRows((r) => r.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  const add = () => {
    setRows((r) => [...r, { key: nextKey, name: "", sessions_per_month: "", cost_per_session: "" }]);
    setNextKey((k) => k + 1);
  };

  return (
    <form action={action} className="space-y-4">
      <Hidden athleteId={athlete.id} fromProfile={fromProfile} />
      <input type="hidden" name="trainers" value={JSON.stringify(rows)} />

      <div>
        <h2 className="text-lg">Trainers</h2>
        <p className="text-sm text-muted">Private trainers or skills coaches. Skip this if they don&apos;t have one.</p>
      </div>

      {rows.map((row, i) => (
        <div key={row.key} className="space-y-3 rounded-xl border border-line p-3">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-muted">Trainer {i + 1}</p>
            <button
              type="button"
              onClick={() => setRows((r) => r.filter((x) => x.key !== row.key))}
              className="min-h-tap px-2 text-sm font-medium text-danger"
            >
              Remove
            </button>
          </div>
          <Field label="Trainer name" value={row.name} onChange={(e) => update(row.key, { name: e.target.value })} />
          <div className="grid grid-cols-2 gap-3">
            <Field
              label="Sessions / month"
              inputMode="numeric"
              value={row.sessions_per_month}
              onChange={(e) => update(row.key, { sessions_per_month: e.target.value })}
              placeholder="e.g. 4"
            />
            <Field
              label="Cost / session ($)"
              inputMode="numeric"
              value={row.cost_per_session}
              onChange={(e) => update(row.key, { cost_per_session: e.target.value })}
              placeholder="Optional"
            />
          </div>
        </div>
      ))}

      <button
        type="button"
        onClick={add}
        className="min-h-tap w-full rounded-xl border border-dashed border-line font-semibold text-accent"
      >
        + Add a trainer
      </button>

      <TextAreaField
        label="Goals"
        name="goals"
        defaultValue={athlete.goals ?? ""}
        placeholder="e.g. Make varsity next year, improve left hand, get stronger"
        hint={athlete.user_id ? `${athlete.name} can also edit their goals.` : undefined}
        required
      />

      {state?.error ? <Notice tone="error">{state.error}</Notice> : null}
      <SubmitButton pendingText="Saving…">{saveLabel(fromProfile)}</SubmitButton>
    </form>
  );
}

// ---------------------------------------------------------------- Screen 4
export function BudgetHealthForm({
  athlete,
  budget,
  fromProfile,
}: {
  athlete: AthleteRow;
  budget: number | null;
  fromProfile: boolean;
}) {
  const [state, action] = useActionState(saveBudgetHealth, undefined);
  return (
    <form action={action} className="space-y-4">
      <Hidden athleteId={athlete.id} fromProfile={fromProfile} />
      <Notice tone="info">
        The budget is private: only parents in your family and your ProX advisor can see it.
        {athlete.user_id ? ` ${athlete.name} can see past injuries, but never the budget or costs.` : ""}
      </Notice>
      <Field
        label="Yearly basketball budget ($)"
        name="yearly_budget"
        inputMode="numeric"
        defaultValue={budget?.toString() ?? ""}
        placeholder="e.g. 5000"
        hint="Everything combined: teams, trainers, camps, gear. A rough number is fine."
      />
      <TextAreaField
        label="Past injuries"
        name="past_injuries"
        defaultValue={athlete.past_injuries ?? ""}
        placeholder="e.g. Sprained right ankle, March 2025 — fully recovered"
        hint="Anything your advisor should know when planning training."
      />

      {state?.error ? <Notice tone="error">{state.error}</Notice> : null}
      <SubmitButton pendingText="Saving…">{saveLabel(fromProfile, true)}</SubmitButton>
      {fromProfile ? null : (
        <button
          type="submit"
          name="skip"
          value="1"
          formNoValidate
          className="min-h-tap w-full rounded-xl font-semibold text-muted"
        >
          Skip for now
        </button>
      )}
    </form>
  );
}
