import "server-only";
import { createClient } from "@/lib/supabase/server";
import { ATHLETE_COLUMNS, SPORT_COLUMNS, sortSports, type AthleteRow, type AthleteSport } from "@/lib/athletes";
import type { Role } from "@/lib/auth";

export type Team = {
  id: string;
  sport_id: string | null;
  name: string;
  type: string;
  season_cost: number | null;
  extra_costs: number | null;
};
export type Trainer = {
  id: string;
  sport_id: string | null;
  name: string;
  sessions_per_month: number | null;
  cost_per_session: number | null;
};

export type AthleteProfile = {
  athlete: AthleteRow;
  /** primary sport first */
  sports: AthleteSport[];
  teams: Team[];
  trainers: Trainer[];
  /** null for athletes: money is never fetched (and the database blocks it anyway) */
  money: { yearly_budget: number | null } | null;
};

/**
 * Load one athlete's profile as the signed-in user. Row Level Security decides
 * whether they may see it at all; money is only loaded for parents and the advisor.
 */
export async function loadAthleteProfile(athleteId: string, role: Role): Promise<AthleteProfile | null> {
  const supabase = await createClient();
  const { data: athlete } = await supabase
    .from("athletes")
    .select(ATHLETE_COLUMNS)
    .eq("id", athleteId)
    .maybeSingle();
  if (!athlete) return null;

  const [{ data: sports }, { data: teams }, { data: trainers }] = await Promise.all([
    supabase.from("athlete_sports").select(SPORT_COLUMNS).eq("athlete_id", athleteId).order("sort_order"),
    supabase.from("athlete_teams").select("id, sport_id, name, type").eq("athlete_id", athleteId).order("sort_order"),
    supabase
      .from("athlete_trainers")
      .select("id, sport_id, name, sessions_per_month")
      .eq("athlete_id", athleteId)
      .order("sort_order"),
  ]);

  const seesMoney = role === "parent" || role === "advisor";
  let teamCosts: { team_id: string; season_cost: number | null; extra_costs: number | null }[] = [];
  let trainerCosts: { trainer_id: string; cost_per_session: number | null }[] = [];
  let money: AthleteProfile["money"] = null;

  if (seesMoney) {
    const teamIds = (teams ?? []).map((t) => t.id);
    const trainerIds = (trainers ?? []).map((t) => t.id);
    const [tc, trc, budget] = await Promise.all([
      teamIds.length
        ? supabase.from("team_costs").select("team_id, season_cost, extra_costs").in("team_id", teamIds)
        : Promise.resolve({ data: [] }),
      trainerIds.length
        ? supabase.from("trainer_costs").select("trainer_id, cost_per_session").in("trainer_id", trainerIds)
        : Promise.resolve({ data: [] }),
      supabase.from("athlete_budgets").select("yearly_budget").eq("athlete_id", athleteId).maybeSingle(),
    ]);
    teamCosts = tc.data ?? [];
    trainerCosts = trc.data ?? [];
    money = { yearly_budget: budget.data?.yearly_budget ?? null };
  }

  return {
    athlete: athlete as AthleteRow,
    sports: sortSports((sports ?? []) as AthleteSport[]),
    teams: (teams ?? []).map((t) => {
      const c = teamCosts.find((x) => x.team_id === t.id);
      return { ...t, season_cost: c?.season_cost ?? null, extra_costs: c?.extra_costs ?? null };
    }),
    trainers: (trainers ?? []).map((t) => {
      const c = trainerCosts.find((x) => x.trainer_id === t.id);
      return { ...t, cost_per_session: c?.cost_per_session ?? null };
    }),
    money,
  };
}
