import "server-only";
import { createClient } from "@/lib/supabase/server";
import { SPORT_COLUMNS, sortSports, type AthleteSport } from "@/lib/athletes";
import type { Role } from "@/lib/auth";
import { monthStart } from "@/lib/months";

export type Plan = {
  id: string;
  athlete_id: string;
  month: string; // YYYY-MM-01
  focus_areas: string[];
  notes: string | null;
  status: "draft" | "published";
  published_at: string | null;
};

export type Session = {
  id: string;
  assignment_id: string;
  date: string;
  minutes: number;
  note: string | null;
  logged_by: string | null;
};

export type AssignmentWithProgress = {
  id: string;
  title: string;
  target: string | null;
  sessions_goal: number;
  sport_id: string | null;
  sort_order: number;
  sessions: Session[];
  done: number;
  minutes: number;
};

export type PlanBundle = {
  plan: Plan | null;
  assignments: AssignmentWithProgress[];
  sports: AthleteSport[];
  /** advisor only; null for families */
  privateNotes: string | null;
};

const PLAN_COLUMNS = "id, athlete_id, month, focus_areas, notes, status, published_at";

/**
 * Load an athlete's plan for one month as the signed-in user. Row Level
 * Security hides drafts from families, so a family simply gets `plan: null`.
 */
export async function loadPlan(athleteId: string, monthKey: string, role: Role): Promise<PlanBundle> {
  const supabase = await createClient();
  const [{ data: plan }, { data: sports }] = await Promise.all([
    supabase.from("plans").select(PLAN_COLUMNS).eq("athlete_id", athleteId).eq("month", monthStart(monthKey)).maybeSingle(),
    supabase.from("athlete_sports").select(SPORT_COLUMNS).eq("athlete_id", athleteId).order("sort_order"),
  ]);
  const sortedSports = sortSports((sports ?? []) as AthleteSport[]);
  if (!plan) return { plan: null, assignments: [], sports: sortedSports, privateNotes: null };

  const [{ data: assignments }, privateNotes] = await Promise.all([
    supabase
      .from("assignments")
      .select("id, title, target, sessions_goal, sport_id, sort_order")
      .eq("plan_id", plan.id)
      .order("sort_order"),
    role === "advisor"
      ? supabase.from("plan_private_notes").select("notes").eq("plan_id", plan.id).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const ids = (assignments ?? []).map((a) => a.id);
  const { data: sessions } = ids.length
    ? await supabase
        .from("homework_sessions")
        .select("id, assignment_id, date, minutes, note, logged_by")
        .in("assignment_id", ids)
        .order("date", { ascending: false })
        .order("created_at", { ascending: false })
    : { data: [] as Session[] };

  return {
    plan: plan as Plan,
    sports: sortedSports,
    privateNotes: privateNotes.data?.notes ?? null,
    assignments: (assignments ?? []).map((a) => {
      const mine = (sessions ?? []).filter((s) => s.assignment_id === a.id) as Session[];
      return {
        ...a,
        sessions: mine,
        done: mine.length,
        minutes: mine.reduce((sum, s) => sum + s.minutes, 0),
      };
    }),
  };
}

/** The most recent plan before this month (to copy from), or null. */
export async function findPreviousPlan(athleteId: string, monthKey: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("plans")
    .select("id, month")
    .eq("athlete_id", athleteId)
    .lt("month", monthStart(monthKey))
    .order("month", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data;
}

export type PlanProgress = { athleteId: string; done: number; goal: number; minutes: number };

/** Sessions done vs goal for each athlete's plan this month (what the user may see). */
export async function loadMonthProgress(athleteIds: string[], monthKey: string): Promise<Map<string, PlanProgress & { status: string }>> {
  const out = new Map<string, PlanProgress & { status: string }>();
  if (!athleteIds.length) return out;
  const supabase = await createClient();
  const { data: plans } = await supabase
    .from("plans")
    .select("id, athlete_id, status")
    .in("athlete_id", athleteIds)
    .eq("month", monthStart(monthKey));
  if (!plans?.length) return out;

  const { data: assignments } = await supabase
    .from("assignments")
    .select("id, plan_id, sessions_goal")
    .in("plan_id", plans.map((p) => p.id));
  const assignmentIds = (assignments ?? []).map((a) => a.id);
  const { data: sessions } = assignmentIds.length
    ? await supabase.from("homework_sessions").select("assignment_id, minutes").in("assignment_id", assignmentIds)
    : { data: [] as { assignment_id: string; minutes: number }[] };

  for (const p of plans) {
    const mine = (assignments ?? []).filter((a) => a.plan_id === p.id);
    const mineIds = new Set(mine.map((a) => a.id));
    const s = (sessions ?? []).filter((x) => mineIds.has(x.assignment_id));
    out.set(p.athlete_id, {
      athleteId: p.athlete_id,
      status: p.status,
      goal: mine.reduce((sum, a) => sum + a.sessions_goal, 0),
      done: s.length,
      minutes: s.reduce((sum, x) => sum + x.minutes, 0),
    });
  }
  return out;
}
