"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSiteUrl } from "@/lib/url";
import { loginEligibility } from "@/lib/age";
import type { FormState } from "@/app/(auth)/actions";

async function requireParent() {
  const profile = await getProfile();
  if (!profile || profile.role !== "parent" || !profile.family_id) return null;
  return profile;
}

export async function addAthlete(_prev: FormState, fd: FormData): Promise<FormState> {
  const parent = await requireParent();
  if (!parent) return { error: "Only parents can add athletes." };

  const name = String(fd.get("name") ?? "").trim();
  const birthYear = Number(fd.get("birth_year"));
  const thisYear = new Date().getFullYear();

  if (!name) return { error: "Enter your athlete's name." };
  if (!Number.isInteger(birthYear) || birthYear < thisYear - 20 || birthYear > thisYear - 5) {
    return { error: "Enter a 4-digit birth year (for example 2012)." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("athletes")
    .insert({ family_id: parent.family_id, name, birth_year: birthYear });
  if (error) return { error: "We couldn't add that athlete. Please try again." };

  // Look the new athlete up separately: asking for it back in the same insert
  // is refused by the security rules (they can't see the row until it's saved).
  const { data: created } = await supabase
    .from("athletes")
    .select("id")
    .eq("family_id", parent.family_id)
    .eq("name", name)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!created) {
    revalidatePath("/family");
    return { success: `${name} was added.` };
  }

  revalidatePath("/family");
  revalidatePath("/home");
  // Go straight into the 4-step profile intake.
  redirect(`/athletes/${created.id}/intake/1`);
}

export async function inviteAthlete(_prev: FormState, fd: FormData): Promise<FormState> {
  const parent = await requireParent();
  if (!parent) return { error: "Only parents can invite athletes." };

  const athleteId = String(fd.get("athlete_id") ?? "");
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const confirmed13 = fd.get("confirm_13") === "on";
  if (!email.includes("@")) return { error: "Enter a valid email address." };
  if (email === parent.email?.toLowerCase()) {
    return { error: "Use your athlete's own email, not yours." };
  }

  const supabase = await createClient();

  // Row Level Security means this only finds athletes in the parent's family.
  const { data: athlete } = await supabase
    .from("athletes")
    .select("id, name, birth_year, user_id")
    .eq("id", athleteId)
    .maybeSingle();
  if (!athlete) return { error: "Athlete not found." };
  if (athlete.user_id) return { error: `${athlete.name} already has a login.` };

  const eligibility = loginEligibility(athlete.birth_year);
  if (eligibility === "too_young") {
    return { error: "Athletes under 13 can't have their own login. You can log everything for them." };
  }
  if (eligibility === "needs_confirm" && !confirmed13) {
    return { error: `Please confirm ${athlete.name} is already 13 or older.` };
  }

  // Clear any older unused invite for this athlete, then record the new one.
  await supabase.from("athlete_invites").delete().eq("athlete_id", athlete.id).is("linked_at", null);
  const { data: invite, error: inviteError } = await supabase
    .from("athlete_invites")
    .insert({
      athlete_id: athlete.id,
      family_id: parent.family_id,
      email,
      confirmed_13_plus: confirmed13,
    })
    .select("id")
    .single();
  if (inviteError || !invite) {
    return { error: inviteError?.message ?? "We couldn't create the invite. Please try again." };
  }

  // Send the invite email (needs the secret key, so it runs only on the server).
  const site = await getSiteUrl();
  const admin = createAdminClient();
  const { error: sendError } = await admin.auth.admin.inviteUserByEmail(email, {
    redirectTo: `${site}/auth/accept-invite`,
    data: { full_name: athlete.name },
  });

  if (sendError) {
    await supabase.from("athlete_invites").delete().eq("id", invite.id);
    if (sendError.code === "email_exists" || /already been registered/i.test(sendError.message)) {
      return { error: "That email already has a ProX account. Use a different email for your athlete." };
    }
    if (sendError.code === "over_email_send_rate_limit") {
      return { error: "Too many emails sent recently. Please wait a few minutes and try again." };
    }
    return { error: "We couldn't send the invite email. Please try again in a minute." };
  }

  revalidatePath("/family");
  revalidatePath("/home");
  return { success: `Invite sent to ${email}. ${athlete.name} should open it on their device to set a password.` };
}
