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

type ProfileResult = { signedIn: false } | { signedIn: true; profile: Profile | null };

/** Who is signed in, and their profile if we can load it. Cached per request. */
const loadProfile = cache(async (): Promise<ProfileResult> => {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) return { signedIn: false };

  const { data, error } = await supabase
    .from("profiles")
    .select("id, role, family_id, full_name, email")
    .eq("id", userId)
    .maybeSingle();
  if (error) console.error("Could not load profile:", error.message);

  return { signedIn: true, profile: (data as Profile | null) ?? null };
});

/** The signed-in user's profile, or null if signed out or not loadable. */
export async function getProfile(): Promise<Profile | null> {
  const result = await loadProfile();
  return result.signedIn ? result.profile : null;
}

/**
 * Use at the top of any signed-in page. Signed-out people go to sign in.
 * Signed in but no profile (a setup problem) goes to a help page; sending
 * them to sign in would bounce straight back here in a loop.
 */
export async function requireProfile(): Promise<Profile> {
  const result = await loadProfile();
  if (!result.signedIn) redirect("/sign-in");
  if (!result.profile) redirect("/account-problem");
  return result.profile;
}

export function firstName(profile: Profile) {
  return profile.full_name?.split(" ")[0] || "there";
}
