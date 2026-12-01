"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { POSITIONS, TEAM_TYPES, parseMoney } from "@/lib/athletes";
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

// ---------- Screen 1: position, height, grad year ----------
export async function saveBasics(_prev: FormState, fd: FormData): Promise<FormState> {
  const athleteId = text(fd, "athlete_id");
  const ctx = await requireParentFor(athleteId);
  if (!ctx) return { error: "Only a parent in this family can edit this profile." };

  const position = text(fd, "position");
  const feet = Number(fd.get("height_feet"));
  const inches = Number(fd.get("height_inches"));
  const gradYear = Number(fd.get("grad_year"));

  if (!POSITIONS.some((p) => p.value === position)) return { error: "Choose a position." };
  if (!Number.isInteger(feet) || feet < 3 || feet > 7 || !Number.isInteger(inches) || inches < 0 || inches > 11) {
    return { error: "Choose a height." };
  }
  if (!Number.isInteger(gradYear)) return { error: "Choose a graduation year." };

  const { error } = await ctx.supabase
    .from("athletes")
    .update({
      position,
      height_inches: feet * 12 + inches,
      grad_year: gradYear,
      intake_step: Math.max(ctx.athlete.intake_step, 1),
    })
    .eq("id", athleteId);
  if (error) return { error: GENERIC };
  finish(athleteId, 1, fd.get("from") === "profile");
}

// ---------- Screen 2: school + teams ----------
type TeamInput = { name: string; type: string; season_cost: string; extra_costs: string };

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
    cleaned.push({ name, type: t.type, sort_order: i, season, extra });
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
      .insert(cleaned.map((t) => ({ athlete_id: athleteId, name: t.name, type: t.type, sort_order: t.sort_order })))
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
type TrainerInput = { name: string; sessions_per_month: string; cost_per_session: string };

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
    cleaned.push({ name, sessions, cost, sort_order: i });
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
