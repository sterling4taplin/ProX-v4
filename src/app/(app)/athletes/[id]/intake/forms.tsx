"use client";

import { useActionState, useState } from "react";
import { saveBasics, saveBudgetHealth, saveSchoolTeams, saveTrainersGoals } from "../../actions";
import { SPORTS, TEAM_TYPES, gradYearOptions, sportName, type AthleteRow, type AthleteSport } from "@/lib/athletes";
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
type SportDraft = { key: number; id?: string; sport: string; other_sport: string; position: string; is_primary: boolean };

export function BasicsForm({
  athlete,
  sports,
  fromProfile,
}: {
  athlete: AthleteRow;
  sports: AthleteSport[];
  fromProfile: boolean;
}) {
  const [state, action] = useActionState(saveBasics, undefined);
  const h = athlete.height_inches;
  const [rows, setRows] = useState<SportDraft[]>(() =>
    sports.length
      ? sports.map((s, i) => ({
          key: i,
          id: s.id,
          sport: s.sport,
          other_sport: s.other_sport ?? "",
          position: s.position ?? "",
          is_primary: s.is_primary,
        }))
      : [{ key: 0, sport: "basketball", other_sport: "", position: "", is_primary: true }],
  );
  const [nextKey, setNextKey] = useState(Math.max(sports.length, 1));

  const update = (key: number, patch: Partial<SportDraft>) =>
    setRows((r) => r.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  const makePrimary = (key: number) => setRows((r) => r.map((row) => ({ ...row, is_primary: row.key === key })));
  const remove = (key: number) =>
    setRows((r) => {
      const left = r.filter((x) => x.key !== key);
      if (left.length && !left.some((x) => x.is_primary)) left[0] = { ...left[0], is_primary: true };
      return left;
    });
  const add = () => {
    const used = new Set(rows.map((r) => r.sport));
    const firstFree = SPORTS.find((x) => x.value !== "other" && !used.has(x.value))?.value ?? "other";
    setRows((r) => [
      ...r,
      { key: nextKey, sport: firstFree, other_sport: "", position: "", is_primary: r.length === 0 },
    ]);
    setNextKey((k) => k + 1);
  };

  return (
    <form action={action} className="space-y-4">
      <Hidden athleteId={athlete.id} fromProfile={fromProfile} />
      <input type="hidden" name="sports" value={JSON.stringify(rows)} />

      <div>
        <h2 className="text-lg">Sports</h2>
        <p className="text-sm text-muted">
          Add every sport {athlete.name} plays. Mark the main one as <strong>Primary</strong>.
        </p>
      </div>

      {rows.map((row, i) => {
        const def = SPORTS.find((x) => x.value === row.sport);
        return (
          <div key={row.key} className={`space-y-3 rounded-xl border p-3 ${row.is_primary ? "border-accent" : "border-line"}`}>
            <div className="flex items-center justify-between gap-2">
              <label className="flex min-h-tap items-center gap-2 text-sm font-semibold">
                <input
                  type="radio"
                  name="primary_choice"
                  checked={row.is_primary}
                  onChange={() => makePrimary(row.key)}
                  className="size-5 accent-accent"
                />
                {row.is_primary ? "Primary sport" : "Make primary"}
              </label>
              {rows.length > 1 ? (
                <button type="button" onClick={() => remove(row.key)} className="min-h-tap px-2 text-sm font-medium text-danger">
                  Remove
                </button>
              ) : null}
            </div>
            <SelectField
              label={`Sport ${i + 1}`}
              value={row.sport}
              onChange={(e) => update(row.key, { sport: e.target.value, position: "", other_sport: "" })}
            >
              {SPORTS.map((x) => (
                <option key={x.value} value={x.value}>
                  {x.label}
                </option>
              ))}
            </SelectField>
            {row.sport === "other" ? (
              <>
                <Field
                  label="Which sport?"
                  value={row.other_sport}
                  onChange={(e) => update(row.key, { other_sport: e.target.value })}
                  placeholder="e.g. Lacrosse"
                />
                <Field
                  label="Position"
                  value={row.position}
                  onChange={(e) => update(row.key, { position: e.target.value })}
                  placeholder="e.g. Attack"
                />
              </>
            ) : (
              <SelectField label="Position" value={row.position} onChange={(e) => update(row.key, { position: e.target.value })}>
                <option value="" disabled>
                  Choose…
                </option>
                {def?.positions.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </SelectField>
            )}
          </div>
        );
      })}

      <button
        type="button"
        onClick={add}
        className="min-h-tap w-full rounded-xl border border-dashed border-line font-semibold text-accent"
      >
        + Add another sport
      </button>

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

/** "Sport" dropdown for a team or trainer. */
function SportTagSelect({
  sports,
  value,
  onChange,
  allowAll,
}: {
  sports: AthleteSport[];
  value: string;
  onChange: (v: string) => void;
  allowAll?: boolean;
}) {
  if (sports.length <= 1) return null; // only one sport: tagged automatically
  return (
    <SelectField label="Sport" value={value} onChange={(e) => onChange(e.target.value)}>
      {allowAll ? <option value="">All sports</option> : null}
      {sports.map((s) => (
        <option key={s.id} value={s.id}>
          {sportName(s)}
        </option>
      ))}
    </SelectField>
  );
}

// ---------------------------------------------------------------- Screen 2
type TeamDraft = { key: number; sport_id: string; name: string; type: string; season_cost: string; extra_costs: string };

export function SchoolTeamsForm({
  athlete,
  sports,
  teams,
  fromProfile,
}: {
  athlete: AthleteRow;
  sports: AthleteSport[];
  teams: Team[];
  fromProfile: boolean;
}) {
  const defaultSport = sports.find((s) => s.is_primary)?.id ?? sports[0]?.id ?? "";
  const [state, action] = useActionState(saveSchoolTeams, undefined);
  const [rows, setRows] = useState<TeamDraft[]>(() =>
    teams.map((t, i) => ({
      key: i,
      sport_id: t.sport_id ?? defaultSport,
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
    setRows((r) => [...r, { key: nextKey, sport_id: defaultSport, name: "", type: "school", season_cost: "", extra_costs: "" }]);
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
          <SportTagSelect sports={sports} value={row.sport_id} onChange={(v) => update(row.key, { sport_id: v })} />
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
type TrainerDraft = { key: number; sport_id: string; name: string; sessions_per_month: string; cost_per_session: string };

export function TrainersGoalsForm({
  athlete,
  sports,
  trainers,
  fromProfile,
}: {
  athlete: AthleteRow;
  sports: AthleteSport[];
  trainers: Trainer[];
  fromProfile: boolean;
}) {
  const defaultSport = sports.length === 1 ? sports[0].id : "";
  const [state, action] = useActionState(saveTrainersGoals, undefined);
  const [rows, setRows] = useState<TrainerDraft[]>(() =>
    trainers.map((t, i) => ({
      key: i,
      sport_id: t.sport_id ?? "",
      name: t.name,
      sessions_per_month: t.sessions_per_month?.toString() ?? "",
      cost_per_session: t.cost_per_session?.toString() ?? "",
    })),
  );
  const [nextKey, setNextKey] = useState(trainers.length);

  const update = (key: number, patch: Partial<TrainerDraft>) =>
    setRows((r) => r.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  const add = () => {
    setRows((r) => [...r, { key: nextKey, sport_id: defaultSport, name: "", sessions_per_month: "", cost_per_session: "" }]);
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
          {sports.length > 1 ? (
            <SportTagSelect sports={sports} value={row.sport_id} onChange={(v) => update(row.key, { sport_id: v })} allowAll />
          ) : null}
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
        label="Yearly sports budget ($)"
        name="yearly_budget"
        inputMode="numeric"
        defaultValue={budget?.toString() ?? ""}
        placeholder="e.g. 5000"
        hint="All sports combined: teams, trainers, camps, gear. A rough number is fine."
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
