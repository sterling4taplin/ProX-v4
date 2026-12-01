import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/auth";

export type AthleteChoice = { id: string; name: string };

/**
 * The athletes a family member can act for, and which one is selected.
 * Athletes: only themselves. Parents: their family (?athlete=… picks one).
 * The advisor gets none.
 */
export async function familyAthletes(profile: Profile, requested?: string) {
  if (profile.role === "advisor") return { athletes: [] as AthleteChoice[], selected: null };
  const supabase = await createClient();
  const query = supabase.from("athletes").select("id, name").order("created_at");
  const { data } =
    profile.role === "athlete" ? await query.eq("user_id", profile.id) : await query.eq("family_id", profile.family_id!);
  const athletes = (data ?? []) as AthleteChoice[];
  const selected = athletes.find((a) => a.id === requested) ?? athletes[0] ?? null;
  return { athletes, selected };
}
