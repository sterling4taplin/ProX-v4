// Game stats helpers (safe for server and browser).
// Season averages and shooting percentages are ALWAYS calculated here from
// the games, never stored in the database.

export type Game = {
  id: string;
  athlete_id: string;
  sport_id: string | null;
  team_id: string | null;
  date: string; // YYYY-MM-DD
  opponent: string;
  result: "W" | "L" | "T" | null;
  team_score: number | null;
  opp_score: number | null;
  minutes_played: number | null;
  started: boolean | null;
  note: string | null;
  pts: number;
  reb: number;
  ast: number;
  stl: number;
  tov: number;
  fgm: number;
  fga: number;
  tpm: number;
  tpa: number;
  ftm: number;
  fta: number;
};

export const GAME_COLUMNS =
  "id, athlete_id, sport_id, team_id, date, opponent, result, team_score, opp_score, minutes_played, started, note, pts, reb, ast, stl, tov, fgm, fga, tpm, tpa, ftm, fta";

// ---------------------------------------------------------------- school years (Aug–Jul)
/** "2026-12-01" → 2026 (the 2026–27 school year); "2027-03-10" → 2026. */
export function schoolYearOf(isoDate: string) {
  const [y, m] = isoDate.split("-").map(Number);
  return m >= 8 ? y : y - 1;
}

/** 2026 → "2026–27" */
export function schoolYearLabel(startYear: number) {
  return `${startYear}–${String((startYear + 1) % 100).padStart(2, "0")}`;
}

// ---------------------------------------------------------------- points from shots
/** Points from made shots: 2 per field goal, +1 extra per 3-pointer, +1 per free throw. */
export function pointsFromShots(fgm: number, tpm: number, ftm: number) {
  return 2 * fgm + tpm + ftm;
}

// ---------------------------------------------------------------- record & averages
export function record(games: Pick<Game, "result">[]) {
  const w = games.filter((g) => g.result === "W").length;
  const l = games.filter((g) => g.result === "L").length;
  const t = games.filter((g) => g.result === "T").length;
  return t ? `${w}–${l}–${t}` : `${w}–${l}`;
}

const avg = (total: number, n: number) => (n ? total / n : 0);
const pct = (made: number, att: number) => (att ? made / att : null);
const sum = (games: Game[], key: keyof Game) => games.reduce((s, g) => s + (Number(g[key]) || 0), 0);

export type BasketballAverages = {
  gp: number;
  record: string;
  ppg: number;
  rpg: number;
  apg: number;
  spg: number;
  topg: number;
  /** null when no attempts */
  fgPct: number | null;
  tpPct: number | null;
  ftPct: number | null;
  /** null when minutes weren't entered for any game */
  mpg: number | null;
  totals: { fgm: number; fga: number; tpm: number; tpa: number; ftm: number; fta: number };
};

export function basketballAverages(games: Game[]): BasketballAverages {
  const n = games.length;
  const withMinutes = games.filter((g) => g.minutes_played !== null);
  const totals = {
    fgm: sum(games, "fgm"),
    fga: sum(games, "fga"),
    tpm: sum(games, "tpm"),
    tpa: sum(games, "tpa"),
    ftm: sum(games, "ftm"),
    fta: sum(games, "fta"),
  };
  return {
    gp: n,
    record: record(games),
    ppg: avg(sum(games, "pts"), n),
    rpg: avg(sum(games, "reb"), n),
    apg: avg(sum(games, "ast"), n),
    spg: avg(sum(games, "stl"), n),
    topg: avg(sum(games, "tov"), n),
    // Percentages use season TOTALS (made ÷ attempted), not an average of game percentages.
    fgPct: pct(totals.fgm, totals.fga),
    tpPct: pct(totals.tpm, totals.tpa),
    ftPct: pct(totals.ftm, totals.fta),
    mpg: withMinutes.length ? avg(sum(withMinutes, "minutes_played"), withMinutes.length) : null,
    totals,
  };
}

export type SimpleSummary = { gp: number; record: string; starts: number; avgMinutes: number | null };

export function simpleSummary(games: Game[]): SimpleSummary {
  const withMinutes = games.filter((g) => g.minutes_played !== null);
  return {
    gp: games.length,
    record: record(games),
    starts: games.filter((g) => g.started).length,
    avgMinutes: withMinutes.length ? avg(sum(withMinutes, "minutes_played"), withMinutes.length) : null,
  };
}

// ---------------------------------------------------------------- formatting
export const one = (n: number) => n.toFixed(1);
export const formatPct = (p: number | null) => (p === null ? "—" : `${(p * 100).toFixed(1)}%`);

export function resultLabel(g: Pick<Game, "result" | "team_score" | "opp_score">) {
  const score = g.team_score !== null && g.opp_score !== null ? ` ${g.team_score}–${g.opp_score}` : "";
  return g.result ? `${g.result}${score}` : score.trim() || "";
}
