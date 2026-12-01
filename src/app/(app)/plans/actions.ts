"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { isMonthKey, monthStart, todayInAppZone } from "@/lib/months";
import type { FormState } from "@/app/(auth)/actions";

const text = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();
const GENERIC = "We couldn't save that. Please try again.";

function refresh(athleteId: string, monthKey: string) {
  revalidatePath(`/athletes/${athleteId}/plans/${monthKey}`);
  revalidatePath(`/athletes/${athleteId}`);
  revalidatePath("/home");
}

async function requireAdvisor() {
  const profile = await getProfile();
  return profile?.role === "advisor" ? profile : null;
}

// ------------------------------------------------------------------ advisor: save / publish
type AssignmentInput = { id?: string; title: string; target: string; sessions_goal: string; sport_id: string };

export async function savePlan(_prev: FormState, fd: FormData): Promise<FormState> {
  if (!(await requireAdvisor())) return { error: "Only the advisor can edit plans." };

  const athleteId = text(fd, "athlete_id");
  const monthKey = text(fd, "month");
  const intent = text(fd, "intent"); // "save" | "publish" | "unpublish"
  if (!isMonthKey(monthKey)) return { error: GENERIC };

  let focusAreas: string[];
  let assignments: AssignmentInput[];
  try {
    focusAreas = (JSON.parse(String(fd.get("focus_areas") ?? "[]")) as string[]).map((f) => String(f).trim()).filter(Boolean);
    assignments = JSON.parse(String(fd.get("assignments") ?? "[]"));
  } catch {
    return { error: GENERIC };
  }

  const cleaned = [];
  for (const [i, a] of assignments.entries()) {
    const title = String(a.title ?? "").trim();
    if (!title) continue;
    const goalRaw = String(a.sessions_goal ?? "").trim();
    const goal = goalRaw === "" ? 0 : Number(goalRaw);
    if (!Number.isInteger(goal) || goal < 0 || goal > 100) {
      return { error: `Sessions goal for "${title}" should be a whole number from 0 to 100.` };
    }
    cleaned.push({
      id: a.id || null,
      title,
      target: String(a.target ?? "").trim() || null,
      sessions_goal: goal,
      sport_id: a.sport_id || null,
      sort_order: i,
    });
  }
  if (intent === "publish" && cleaned.length === 0) {
    return { error: "Add at least one homework assignment before publishing." };
  }

  const supabase = await createClient();
  const month = monthStart(monthKey);
  const { data: existing } = await supabase
    .from("plans")
    .select("id, status")
    .eq("athlete_id", athleteId)
    .eq("month", month)
    .maybeSingle();

  const status = intent === "publish" ? "published" : intent === "unpublish" ? "draft" : existing?.status ?? "draft";
  const planFields = {
    focus_areas: focusAreas,
    notes: text(fd, "notes") || null,
    status,
    ...(intent === "publish" ? { published_at: new Date().toISOString() } : {}),
  };

  let planId = existing?.id;
  if (planId) {
    const { error } = await supabase.from("plans").update(planFields).eq("id", planId);
    if (error) return { error: GENERIC };
  } else {
    const { data: created, error } = await supabase
      .from("plans")
      .insert({ athlete_id: athleteId, month, ...planFields })
      .select("id")
      .single();
    if (error || !created) return { error: GENERIC };
    planId = created.id;
  }

  // Assignments: update in place so logged sessions stay attached.
  const { data: current } = await supabase.from("assignments").select("id").eq("plan_id", planId);
  const currentIds = new Set((current ?? []).map((r) => r.id));
  const keep = new Set(cleaned.map((a) => a.id).filter((id): id is string => Boolean(id && currentIds.has(id))));
  const remove = [...currentIds].filter((id) => !keep.has(id));
  if (remove.length) {
    const { error } = await supabase.from("assignments").delete().in("id", remove);
    if (error) return { error: GENERIC };
  }
  for (const a of cleaned) {
    const row = { title: a.title, target: a.target, sessions_goal: a.sessions_goal, sport_id: a.sport_id, sort_order: a.sort_order };
    const { error } =
      a.id && keep.has(a.id)
        ? await supabase.from("assignments").update(row).eq("id", a.id)
        : await supabase.from("assignments").insert({ ...row, plan_id: planId });
    if (error) return { error: GENERIC };
  }

  const privateNotes = text(fd, "private_notes");
  const { error: notesError } = await supabase
    .from("plan_private_notes")
    .upsert({ plan_id: planId, notes: privateNotes || null });
  if (notesError) return { error: GENERIC };

  refresh(athleteId, monthKey);
  // Reload the editor after a save so it has the saved assignment ids.
  if (intent === "save") redirect(`/athletes/${athleteId}/plans/${monthKey}/edit?saved=1`);
  redirect(`/athletes/${athleteId}/plans/${monthKey}`);
}

// ------------------------------------------------------------------ advisor: copy last month
export async function copyPreviousPlan(fd: FormData) {
  if (!(await requireAdvisor())) return;
  const athleteId = text(fd, "athlete_id");
  const monthKey = text(fd, "month");
  const fromPlanId = text(fd, "from_plan_id");
  if (!isMonthKey(monthKey) || !fromPlanId) return;

  const supabase = await createClient();
  const [{ data: from }, { data: fromAssignments }, { data: fromNotes }] = await Promise.all([
    supabase.from("plans").select("focus_areas, notes").eq("id", fromPlanId).maybeSingle(),
    supabase.from("assignments").select("title, target, sessions_goal, sport_id, sort_order").eq("plan_id", fromPlanId),
    supabase.from("plan_private_notes").select("notes").eq("plan_id", fromPlanId).maybeSingle(),
  ]);
  if (!from) return;

  const { data: created } = await supabase
    .from("plans")
    .insert({
      athlete_id: athleteId,
      month: monthStart(monthKey),
      focus_areas: from.focus_areas,
      notes: from.notes,
      status: "draft",
    })
    .select("id")
    .single();
  if (!created) return;

  if (fromAssignments?.length) {
    await supabase.from("assignments").insert(fromAssignments.map((a) => ({ ...a, plan_id: created.id })));
  }
  if (fromNotes?.notes) {
    await supabase.from("plan_private_notes").insert({ plan_id: created.id, notes: fromNotes.notes });
  }
  refresh(athleteId, monthKey);
  redirect(`/athletes/${athleteId}/plans/${monthKey}/edit`);
}

// ------------------------------------------------------------------ families: log / delete sessions
export async function logSession(_prev: FormState, fd: FormData): Promise<FormState> {
  const profile = await getProfile();
  if (!profile || (profile.role !== "parent" && profile.role !== "athlete")) {
    return { error: "Only the family can log homework." };
  }
  const assignmentId = text(fd, "assignment_id");
  const athleteId = text(fd, "athlete_id");
  const monthKey = text(fd, "month");
  const date = text(fd, "date");
  const minutes = Number(fd.get("minutes"));
  const note = text(fd, "note") || null;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: "Choose the date of the session." };
  if (date > todayInAppZone()) return { error: "That date is in the future." };
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 600) {
    return { error: "Minutes should be a number from 1 to 600." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("homework_sessions")
    .insert({ assignment_id: assignmentId, date, minutes, note, logged_by: profile.id });
  if (error) return { error: GENERIC };

  refresh(athleteId, monthKey);
  return { success: "Session logged. Nice work!" };
}

export async function deleteSession(fd: FormData) {
  const profile = await getProfile();
  if (!profile) return;
  const supabase = await createClient();
  // The database only lets parents delete family sessions, and athletes their own.
  await supabase.from("homework_sessions").delete().eq("id", text(fd, "session_id"));
  refresh(text(fd, "athlete_id"), text(fd, "month"));
}
