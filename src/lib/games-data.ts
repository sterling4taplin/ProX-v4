import "server-only";
import { createClient } from "@/lib/supabase/server";
import { SPORT_COLUMNS, sortSports, type AthleteSport } from "@/lib/athletes";
import { GAME_COLUMNS, type Game } from "@/lib/games";

/** Everything the stats and game screens need for one athlete (Row Level Security applies). */
export async function loadGameContext(athleteId: string) {
  const supabase = await createClient();
  const [{ data: athlete }, { data: sports }, { data: teams }, { data: games }] = await Promise.all([
    supabase.from("athletes").select("id, name").eq("id", athleteId).maybeSingle(),
    supabase.from("athlete_sports").select(SPORT_COLUMNS).eq("athlete_id", athleteId).order("sort_order"),
    supabase.from("athlete_teams").select("id, name, sport_id").eq("athlete_id", athleteId).order("sort_order"),
    supabase
      .from("games")
      .select(GAME_COLUMNS)
      .eq("athlete_id", athleteId)
      .order("date", { ascending: false })
      .order("created_at", { ascending: false }),
  ]);
  return {
    athlete,
    sports: sortSports((sports ?? []) as AthleteSport[]),
    teams: (teams ?? []) as { id: string; name: string; sport_id: string | null }[],
    games: (games ?? []) as Game[],
  };
}
