import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Role = "parent" | "athlete" | "advisor";

export type Profile = {
  id: string;
  role: Role;
  family_id: string | null;
  full_name: string | null;
  email: string | null;
};

/** The signed-in user's profile, or null if signed out. Cached per request. */
export const getProfile = cache(async (): Promise<Profile | null> => {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) return null;

  const { data } = await supabase
    .from("profiles")
    .select("id, role, family_id, full_name, email")
    .eq("id", userId)
    .maybeSingle();

  return (data as Profile | null) ?? null;
});

/** Use at the top of any signed-in page. Sends signed-out people to sign in. */
export async function requireProfile(): Promise<Profile> {
  const profile = await getProfile();
  if (!profile) redirect("/sign-in");
  return profile;
}

export function firstName(profile: Profile) {
  return profile.full_name?.split(" ")[0] || "there";
}
