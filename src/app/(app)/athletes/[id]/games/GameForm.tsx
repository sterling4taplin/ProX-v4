"use client";

import { useActionState, useState } from "react";
import { saveGame } from "@/app/(app)/games/actions";
import { sportName, type AthleteSport } from "@/lib/athletes";
import { pointsFromShots, type Game } from "@/lib/games";
import { todayInAppZone } from "@/lib/months";
import { Field, Notice, SelectField, TextAreaField } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";

type TeamOption = { id: string; name: string; sport_id: string | null };

const BOX: { key: keyof Game; label: string }[] = [
  { key: "reb", label: "REB" },
  { key: "ast", label: "AST" },
  { key: "stl", label: "STL" },
  { key: "tov", label: "TOV" },
];
const SHOTS: { made: keyof Game; att: keyof Game; label: string }[] = [
  { made: "fgm", att: "fga", label: "Field goals" },
  { made: "tpm", att: "tpa", label: "3-pointers" },
  { made: "ftm", att: "fta", label: "Free throws" },
];

export function GameForm({
  athleteId,
  sports,
  teams,
  game,
}: {
  athleteId: string;
  sports: AthleteSport[];
  teams: TeamOption[];
  game?: Game;
}) {
  const [state, action] = useActionState(saveGame, undefined);
  const [sportId, setSportId] = useState(game?.sport_id ?? sports.find((s) => s.is_primary)?.id ?? sports[0]?.id ?? "");
  const sport = sports.find((s) => s.id === sportId);
  const isBasketball = sport?.sport === "basketball";
  const teamsForSport = teams.filter((t) => !t.sport_id || t.sport_id === sportId);
  const [result, setResult] = useState<string>(game?.result ?? "");
  const [shots, setShots] = useState({
    fgm: game ? String(game.fgm || "") : "",
    tpm: game ? String(game.tpm || "") : "",
    ftm: game ? String(game.ftm || "") : "",
  });
  const autoPts = pointsFromShots(Number(shots.fgm) || 0, Number(shots.tpm) || 0, Number(shots.ftm) || 0);
  const hasExtras = Boolean(
    game && (game.team_score !== null || game.opp_score !== null || game.minutes_played !== null || game.started !== null || game.note),
  );
  const num = (v: number | undefined) => (game && v ? String(v) : "");

  if (sports.length === 0) {
    return <Notice tone="info">Add a sport to this athlete&apos;s profile first (Profile → Sports &amp; basics → Edit).</Notice>;
  }

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="athlete_id" value={athleteId} />
      {game ? <input type="hidden" name="game_id" value={game.id} /> : null}
      <input type="hidden" name="is_basketball" value={isBasketball ? "1" : "0"} />
      <input type="hidden" name="result" value={result} />

      <section className="space-y-3 rounded-2xl border border-line bg-card p-4">
        {sports.length > 1 ? (
          <SelectField label="Sport" name="sport_id" value={sportId} onChange={(e) => setSportId(e.target.value)}>
            {sports.map((s) => (
              <option key={s.id} value={s.id}>
                {sportName(s)}
              </option>
            ))}
          </SelectField>
        ) : (
          <input type="hidden" name="sport_id" value={sportId} />
        )}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Date" name="date" type="date" defaultValue={game?.date ?? todayInAppZone()} max={todayInAppZone()} required />
          <SelectField label="Team" name="team_id" defaultValue={game?.team_id ?? teamsForSport[0]?.id ?? ""} key={sportId}>
            <option value="">No team</option>
            {teamsForSport.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </SelectField>
        </div>
        <Field label="Opponent" name="opponent" defaultValue={game?.opponent ?? ""} placeholder="e.g. Westview" autoComplete="off" required />

        <fieldset>
          <legend className="mb-1 text-sm font-medium text-ink">Result</legend>
          <div className="grid grid-cols-3 gap-2" role="radiogroup">
            {[
              { v: "W", label: "Win" },
              { v: "L", label: "Loss" },
              { v: "T", label: "Tie" },
            ].map((r) => (
              <button
                key={r.v}
                type="button"
                role="radio"
                aria-checked={result === r.v}
                onClick={() => setResult(result === r.v ? "" : r.v)}
                className={`min-h-tap rounded-xl border font-semibold ${
                  result === r.v ? "border-accent bg-accent text-white" : "border-line bg-card text-ink"
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </fieldset>
      </section>

      {isBasketball ? (
        <section className="space-y-3 rounded-2xl border border-line bg-card p-4">
          <div>
            <h2 className="text-xl">Box score</h2>
            <p className="text-sm text-muted">Leave anything blank for 0.</p>
          </div>
          {SHOTS.map((s) => (
            <div key={s.label}>
              <p className="mb-1 text-sm font-medium">{s.label}</p>
              <div className="grid grid-cols-2 gap-3">
                <Field
                  label="Made"
                  name={s.made}
                  inputMode="numeric"
                  value={shots[s.made as "fgm" | "tpm" | "ftm"]}
                  onChange={(e) => setShots((v) => ({ ...v, [s.made]: e.target.value }))}
                />
                <Field label="Attempted" name={s.att} inputMode="numeric" defaultValue={num(game?.[s.att] as number)} />
              </div>
            </div>
          ))}
          <Field
            label="Points"
            name="pts"
            inputMode="numeric"
            defaultValue={game ? String(game.pts) : ""}
            placeholder={autoPts ? `${autoPts} (from shots)` : "Auto from shots"}
            hint="Leave blank to calculate from the shots above."
          />
          <div className="grid grid-cols-4 gap-2">
            {BOX.map((b) => (
              <Field key={b.key} label={b.label} name={b.key} inputMode="numeric" defaultValue={num(game?.[b.key] as number)} />
            ))}
          </div>
        </section>
      ) : null}

      <details open={hasExtras} className="rounded-2xl border border-line bg-card p-4">
        <summary className="flex min-h-tap cursor-pointer items-center font-semibold text-accent">More details (optional)</summary>
        <div className="mt-2 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Our score" name="team_score" inputMode="numeric" defaultValue={game?.team_score?.toString() ?? ""} />
            <Field label="Their score" name="opp_score" inputMode="numeric" defaultValue={game?.opp_score?.toString() ?? ""} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Minutes played" name="minutes_played" inputMode="numeric" defaultValue={game?.minutes_played?.toString() ?? ""} />
            <SelectField label="Started?" name="started" defaultValue={game?.started === true ? "yes" : game?.started === false ? "no" : ""}>
              <option value="">—</option>
              <option value="yes">Starter</option>
              <option value="no">Bench</option>
            </SelectField>
          </div>
          <TextAreaField label="Note" name="note" defaultValue={game?.note ?? ""} placeholder="e.g. Played through ankle soreness" />
        </div>
      </details>

      {state?.error ? <Notice tone="error">{state.error}</Notice> : null}
      <SubmitButton pendingText="Saving…">{game ? "Save changes" : "Save game"}</SubmitButton>
    </form>
  );
}
