"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { SPORTS, TEAM_TYPES, parseMoney, sportName } from "@/lib/athletes";
import type { FormState } from "@/app/(auth)/actions";

const text = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();
const GENERIC = "We couldn't save that. Please try again.";

/** Only parents edit profiles; RLS also enforces "their own family". */
async function requireParentFor(athleteId: string) {
  const profile = await getProfile();
  if (!profile || profile.role !== "parent") return null;
  const supabase = await createClient();
  const { data: athlete } = await supabase
    .from("athletes")
    .select("id, intake_step")
    .eq("id", athleteId)
    .maybeSingle();
  if (!athlete) return null;
  return { supabase, athlete };
}

/** After saving a screen: back to the profile when editing, else on to the next screen. */
function finish(athleteId: string, step: number, fromProfile: boolean): never {
  revalidatePath(`/athletes/${athleteId}`);
  revalidatePath("/family");
  revalidatePath("/home");
  if (fromProfile || step >= 4) redirect(`/athletes/${athleteId}${step >= 4 && !fromProfile ? "?done=1" : ""}`);
  redirect(`/athletes/${athleteId}/intake/${step + 1}`);
}

// ---------- Screen 1: sports + positions, height, grad year ----------
type SportInput = { id?: string; sport: string; other_sport: string; position: string; is_primary: boolean };

export async function saveBasics(_prev: FormState, fd: FormData): Promise<FormState> {
  const athleteId = text(fd, "athlete_id");
  const ctx = await requireParentFor(athleteId);
  if (!ctx) return { error: "Only a parent in this family can edit this profile." };

  let sports: SportInput[];
  try {
    sports = JSON.parse(String(fd.get("sports") ?? "[]"));
  } catch {
    return { error: GENERIC };
  }
  if (sports.length === 0) return { error: "Add at least one sport." };

  const seen = new Set<string>();
  const cleaned = [];
  for (const [i, s] of sports.entries()) {
    const def = SPORTS.find((x) => x.value === s.sport);
    if (!def) return { error: "Choose a sport for each row." };
    const other = s.sport === "other" ? String(s.other_sport ?? "").trim() : null;
    if (s.sport === "other" && !other) return { error: "Type the name of the other sport." };
    const position = String(s.position ?? "").trim();
    const label = sportName({ sport: s.sport, other_sport: other });
    if (!position) return { error: `Choose a position for ${label}.` };
    if (def.positions.length && !def.positions.some((p) => p.value === position)) {
      return { error: `Choose a position for ${label}.` };
    }
    const dupKey = `${s.sport}|${(other ?? "").toLowerCase()}`;
    if (seen.has(dupKey)) return { error: `${label} is listed twice.` };
    seen.add(dupKey);
    cleaned.push({ id: s.id || null, sport: s.sport, other_sport: other, position, is_primary: Boolean(s.is_primary), sort_order: i });
  }
  // Exactly one primary: the one chosen, or else the first.
  const primaryIndex = Math.max(0, cleaned.findIndex((s) => s.is_primary));
  cleaned.forEach((s, i) => (s.is_primary = i === primaryIndex));

  const feet = Number(fd.get("height_feet"));
  const inches = Number(fd.get("height_inches"));
  const gradYear = Number(fd.get("grad_year"));
  if (!Number.isInteger(feet) || feet < 3 || feet > 7 || !Number.isInteger(inches) || inches < 0 || inches > 11) {
    return { error: "Choose a height." };
  }
  if (!Number.isInteger(gradYear)) return { error: "Choose a graduation year." };

  const { supabase } = ctx;
  const { error } = await supabase
    .from("athletes")
    .update({
      height_inches: feet * 12 + inches,
      grad_year: gradYear,
      intake_step: Math.max(ctx.athlete.intake_step, 1),
    })
    .eq("id", athleteId);
  if (error) return { error: GENERIC };

  // Update the sports list in place, so team/trainer sport tags stay linked.
  const { data: existing } = await supabase.from("athlete_sports").select("id").eq("athlete_id", athleteId);
  const keepIds = cleaned.map((s) => s.id).filter(Boolean) as string[];
  const removeIds = (existing ?? []).map((r) => r.id).filter((id) => !keepIds.includes(id));
  if (removeIds.length) {
    const { error: delError } = await supabase.from("athlete_sports").delete().in("id", removeIds);
    if (delError) return { error: GENERIC };
  }
  // Clear "primary" first so the one-primary rule is never broken mid-save.
  await supabase.from("athlete_sports").update({ is_primary: false }).eq("athlete_id", athleteId);

  for (const s of cleaned) {
    const row = {
      sport: s.sport,
      other_sport: s.other_sport,
      position: s.position,
      is_primary: s.is_primary,
      sort_order: s.sort_order,
    };
    const { error: sportError } =
      s.id && keepIds.includes(s.id) && (existing ?? []).some((r) => r.id === s.id)
        ? await supabase.from("athlete_sports").update(row).eq("id", s.id)
        : await supabase.from("athlete_sports").insert({ ...row, athlete_id: athleteId });
    if (sportError) {
      return {
        error: sportError.code === "23505" ? "Each sport can only be listed once." : GENERIC,
      };
    }
  }
  finish(athleteId, 1, fd.get("from") === "profile");
}

/** The ids of this athlete's sports, for checking team/trainer tags. */
async function sportIdsFor(supabase: Awaited<ReturnType<typeof createClient>>, athleteId: string) {
  const { data } = await supabase.from("athlete_sports").select("id").eq("athlete_id", athleteId);
  return new Set((data ?? []).map((r) => r.id));
}

// ---------- Screen 2: school + teams ----------
type TeamInput = { name: string; type: string; sport_id: string; season_cost: string; extra_costs: string };

export async function saveSchoolTeams(_prev: FormState, fd: FormData): Promise<FormState> {
  const athleteId = text(fd, "athlete_id");
  const ctx = await requireParentFor(athleteId);
  if (!ctx) return { error: "Only a parent in this family can edit this profile." };

  const school = text(fd, "school");
  if (!school) return { error: "Enter their school." };

  let teams: TeamInput[];
  try {
    teams = JSON.parse(String(fd.get("teams") ?? "[]"));
  } catch {
    return { error: GENERIC };
  }
  const validSports = await sportIdsFor(ctx.supabase, athleteId);
  const cleaned = [];
  for (const [i, t] of teams.entries()) {
    const name = String(t.name ?? "").trim();
    if (!name) continue; // ignore empty rows
    if (!TEAM_TYPES.some((x) => x.value === t.type)) return { error: `Choose a type for ${name}.` };
    const season = parseMoney(t.season_cost);
    const extra = parseMoney(t.extra_costs);
    if (Number.isNaN(season) || Number.isNaN(extra)) {
      return { error: `Costs for ${name} should be whole dollar amounts, like 1200.` };
    }
    const sportId = t.sport_id && validSports.has(t.sport_id) ? t.sport_id : null;
    cleaned.push({ name, type: t.type, sport_id: sportId, sort_order: i, season, extra });
  }

  const { supabase } = ctx;
  const { error: athleteError } = await supabase
    .from("athletes")
    .update({ school, intake_step: Math.max(ctx.athlete.intake_step, 2) })
    .eq("id", athleteId);
  if (athleteError) return { error: GENERIC };

  // Replace the team list (costs are removed with their team).
  const { error: deleteError } = await supabase.from("athlete_teams").delete().eq("athlete_id", athleteId);
  if (deleteError) return { error: GENERIC };

  if (cleaned.length) {
    const { data: inserted, error } = await supabase
      .from("athlete_teams")
      .insert(
        cleaned.map((t) => ({
          athlete_id: athleteId,
          sport_id: t.sport_id,
          name: t.name,
          type: t.type,
          sort_order: t.sort_order,
        })),
      )
      .select("id, sort_order");
    if (error || !inserted) return { error: GENERIC };

    const costs = cleaned
      .filter((t) => t.season !== null || t.extra !== null)
      .map((t) => ({
        team_id: inserted.find((row) => row.sort_order === t.sort_order)!.id,
        season_cost: t.season,
        extra_costs: t.extra,
      }));
    if (costs.length) {
      const { error: costError } = await supabase.from("team_costs").insert(costs);
      if (costError) return { error: GENERIC };
    }
  }
  finish(athleteId, 2, fd.get("from") === "profile");
}

// ---------- Screen 3: trainers + goals ----------
type TrainerInput = { name: string; sport_id: string; sessions_per_month: string; cost_per_session: string };

export async function saveTrainersGoals(_prev: FormState, fd: FormData): Promise<FormState> {
  const athleteId = text(fd, "athlete_id");
  const ctx = await requireParentFor(athleteId);
  if (!ctx) return { error: "Only a parent in this family can edit this profile." };

  const goals = text(fd, "goals");
  if (!goals) return { error: "Add at least one goal, even a short one." };

  let trainers: TrainerInput[];
  try {
    trainers = JSON.parse(String(fd.get("trainers") ?? "[]"));
  } catch {
    return { error: GENERIC };
  }
  const validSports = await sportIdsFor(ctx.supabase, athleteId);
  const cleaned = [];
  for (const [i, t] of trainers.entries()) {
    const name = String(t.name ?? "").trim();
    if (!name) continue;
    const sessionsRaw = String(t.sessions_per_month ?? "").trim();
    const sessions = sessionsRaw === "" ? null : Number(sessionsRaw);
    if (sessions !== null && (!Number.isInteger(sessions) || sessions < 0 || sessions > 60)) {
      return { error: `Sessions per month for ${name} should be a number from 0 to 60.` };
    }
    const cost = parseMoney(t.cost_per_session);
    if (Number.isNaN(cost)) return { error: `Cost per session for ${name} should be a whole dollar amount, like 75.` };
    const sportId = t.sport_id && validSports.has(t.sport_id) ? t.sport_id : null; // null = all sports
    cleaned.push({ name, sport_id: sportId, sessions, cost, sort_order: i });
  }

  const { supabase } = ctx;
  const { error: athleteError } = await supabase
    .from("athletes")
    .update({ goals, intake_step: Math.max(ctx.athlete.intake_step, 3) })
    .eq("id", athleteId);
  if (athleteError) return { error: GENERIC };

  const { error: deleteError } = await supabase.from("athlete_trainers").delete().eq("athlete_id", athleteId);
  if (deleteError) return { error: GENERIC };

  if (cleaned.length) {
    const { data: inserted, error } = await supabase
      .from("athlete_trainers")
      .insert(
        cleaned.map((t) => ({
          athlete_id: athleteId,
          sport_id: t.sport_id,
          name: t.name,
          sessions_per_month: t.sessions,
          sort_order: t.sort_order,
        })),
      )
      .select("id, sort_order");
    if (error || !inserted) return { error: GENERIC };

    const costs = cleaned
      .filter((t) => t.cost !== null)
      .map((t) => ({
        trainer_id: inserted.find((row) => row.sort_order === t.sort_order)!.id,
        cost_per_session: t.cost,
      }));
    if (costs.length) {
      const { error: costError } = await supabase.from("trainer_costs").insert(costs);
      if (costError) return { error: GENERIC };
    }
  }
  finish(athleteId, 3, fd.get("from") === "profile");
}

// ---------- Screen 4: budget + injuries (skippable) ----------
export async function saveBudgetHealth(_prev: FormState, fd: FormData): Promise<FormState> {
  const athleteId = text(fd, "athlete_id");
  const ctx = await requireParentFor(athleteId);
  if (!ctx) return { error: "Only a parent in this family can edit this profile." };
  const { supabase } = ctx;
  const fromProfile = fd.get("from") === "profile";

  if (fd.get("skip") === "1") {
    const { error } = await supabase.from("athletes").update({ intake_step: 4 }).eq("id", athleteId);
    if (error) return { error: GENERIC };
    finish(athleteId, 4, fromProfile);
  }

  const budget = parseMoney(fd.get("yearly_budget"));
  if (Number.isNaN(budget)) return { error: "The yearly budget should be a whole dollar amount, like 5000." };
  const injuries = text(fd, "past_injuries") || null;

  const { error } = await supabase
    .from("athletes")
    .update({ past_injuries: injuries, intake_step: 4 })
    .eq("id", athleteId);
  if (error) return { error: GENERIC };

  if (budget === null) {
    await supabase.from("athlete_budgets").delete().eq("athlete_id", athleteId);
  } else {
    const { error: budgetError } = await supabase
      .from("athlete_budgets")
      .upsert({ athlete_id: athleteId, yearly_budget: budget });
    if (budgetError) return { error: GENERIC };
  }
  finish(athleteId, 4, fromProfile);
}

// ---------- Athletes editing their own goals ----------
export async function saveMyGoals(_prev: FormState, fd: FormData): Promise<FormState> {
  const profile = await getProfile();
  if (!profile) return { error: "Please sign in again." };
  const athleteId = text(fd, "athlete_id");
  const goals = text(fd, "goals");
  if (!goals) return { error: "Add at least one goal." };

  const supabase = await createClient();
  // The database only allows this for the athlete themself (or their parent).
  const { data, error } = await supabase
    .from("athletes")
    .update({ goals })
    .eq("id", athleteId)
    .select("id");
  if (error || !data?.length) return { error: GENERIC };

  revalidatePath(`/athletes/${athleteId}`);
  return { success: "Goals saved." };
}
