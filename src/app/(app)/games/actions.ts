"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { todayInAppZone } from "@/lib/months";
import { pointsFromShots } from "@/lib/games";
import type { FormState } from "@/app/(auth)/actions";

const text = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();
const GENERIC = "We couldn't save that game. Please try again.";

/** Blank → null; otherwise a whole number in range, or NaN if invalid. */
function optionalInt(fd: FormData, key: string, max: number) {
  const raw = text(fd, key);
  if (raw === "") return null;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 0 && n <= max ? n : NaN;
}

function refresh(athleteId: string) {
  revalidatePath(`/athletes/${athleteId}/games`);
  revalidatePath(`/athletes/${athleteId}`);
  revalidatePath("/home");
}

export async function saveGame(_prev: FormState, fd: FormData): Promise<FormState> {
  const profile = await getProfile();
  if (!profile || profile.role !== "parent") return { error: "Only parents can log games." };

  const athleteId = text(fd, "athlete_id");
  const gameId = text(fd, "game_id");
  const sportId = text(fd, "sport_id");
  const isBasketball = fd.get("is_basketball") === "1";
  const date = text(fd, "date");
  const opponent = text(fd, "opponent");
  const resultRaw = text(fd, "result");

  if (!sportId) return { error: "Choose the sport." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: "Choose the game date." };
  if (date > todayInAppZone()) return { error: "That date is in the future." };
  if (!opponent) return { error: "Enter the opponent." };

  // Optional extras
  const teamScore = optionalInt(fd, "team_score", 300);
  const oppScore = optionalInt(fd, "opp_score", 300);
  const minutes = optionalInt(fd, "minutes_played", 150);
  if ([teamScore, oppScore].some(Number.isNaN)) return { error: "Scores should be whole numbers." };
  if (Number.isNaN(minutes)) return { error: "Minutes played should be a number from 0 to 150." };
  const startedRaw = text(fd, "started");
  const started = startedRaw === "yes" ? true : startedRaw === "no" ? false : null;

  // Result: as chosen, or worked out from the score if both were entered.
  let result: "W" | "L" | "T" | null = resultRaw === "W" || resultRaw === "L" || resultRaw === "T" ? resultRaw : null;
  if (!result && teamScore !== null && oppScore !== null) {
    result = teamScore > oppScore ? "W" : teamScore < oppScore ? "L" : "T";
  }

  // Basketball box score (blank = 0). Other sports keep zeros.
  const box = { pts: 0, reb: 0, ast: 0, stl: 0, tov: 0, fgm: 0, fga: 0, tpm: 0, tpa: 0, ftm: 0, fta: 0 };
  if (isBasketball) {
    for (const key of Object.keys(box) as (keyof typeof box)[]) {
      if (key === "pts") continue;
      const v = optionalInt(fd, key, 200);
      if (Number.isNaN(v)) return { error: `${key.toUpperCase()} should be a whole number.` };
      box[key] = v ?? 0;
    }
    if (box.fgm > box.fga) return { error: "Field goals made can't be more than attempted." };
    if (box.tpm > box.tpa) return { error: "3-pointers made can't be more than attempted." };
    if (box.ftm > box.fta) return { error: "Free throws made can't be more than attempted." };
    if (box.tpm > box.fgm) return { error: "3-pointers made are also field goals made, so FGM must be at least 3PM." };
    if (box.tpa > box.fga) return { error: "3-point attempts are also field goal attempts, so FGA must be at least 3PA." };
    const pts = optionalInt(fd, "pts", 200);
    if (Number.isNaN(pts)) return { error: "Points should be a whole number." };
    box.pts = pts ?? pointsFromShots(box.fgm, box.tpm, box.ftm);
  }

  const row = {
    athlete_id: athleteId,
    sport_id: sportId,
    team_id: text(fd, "team_id") || null,
    date,
    opponent,
    result,
    team_score: teamScore,
    opp_score: oppScore,
    minutes_played: minutes,
    started,
    note: text(fd, "note") || null,
    ...box,
  };

  const supabase = await createClient();
  const { error } = gameId
    ? await supabase.from("games").update(row).eq("id", gameId)
    : await supabase.from("games").insert(row);
  if (error) return { error: GENERIC };

  refresh(athleteId);
  redirect(`/athletes/${athleteId}/games?saved=1`);
}

export async function deleteGame(fd: FormData) {
  const profile = await getProfile();
  if (!profile || profile.role !== "parent") return;
  const athleteId = text(fd, "athlete_id");
  const supabase = await createClient();
  await supabase.from("games").delete().eq("id", text(fd, "game_id"));
  refresh(athleteId);
  redirect(`/athletes/${athleteId}/games`);
}
