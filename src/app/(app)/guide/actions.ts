"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { LISTING_TYPES, RATINGS, SPORT_TAGS, safeLink } from "@/lib/content";
import type { FormState } from "@/app/(auth)/actions";

const text = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();

export async function saveListing(_prev: FormState, fd: FormData): Promise<FormState> {
  const profile = await getProfile();
  if (profile?.role !== "advisor") return { error: "Only the advisor can edit the guide." };

  const id = text(fd, "id");
  const name = text(fd, "name");
  const type = text(fd, "type");
  const rating = text(fd, "rating");
  const sport = text(fd, "sport");
  const website = text(fd, "website");
  if (!name) return { error: "Enter a name." };
  if (!LISTING_TYPES.some((t) => t.value === type)) return { error: "Choose a type." };
  if (!RATINGS.some((r) => r.value === rating)) return { error: "Choose a rating." };
  if (sport && !SPORT_TAGS.some((s) => s.value === sport)) return { error: "Choose a sport." };
  if (website && !safeLink(website)) return { error: "The website should start with https://" };

  const row = {
    name,
    type,
    rating,
    sport: sport || null,
    website: website || null,
    cost: text(fd, "cost") || null,
    region: text(fd, "region") || null,
    take: text(fd, "take") || null,
  };
  const supabase = await createClient();
  const { error } = id
    ? await supabase.from("guide_listings").update(row).eq("id", id)
    : await supabase.from("guide_listings").insert(row);
  if (error) return { error: "We couldn't save that listing. Please try again." };

  // Added from a family's request? Mark the request as added.
  const requestId = text(fd, "request_id");
  if (requestId) await supabase.from("guide_requests").update({ status: "added" }).eq("id", requestId);

  revalidatePath("/guide");
  redirect("/guide?saved=1");
}

export async function deleteListing(fd: FormData) {
  const profile = await getProfile();
  if (profile?.role !== "advisor") return;
  const supabase = await createClient();
  await supabase.from("guide_listings").delete().eq("id", text(fd, "id"));
  revalidatePath("/guide");
  redirect("/guide");
}

export async function askAboutProgram(_prev: FormState, fd: FormData): Promise<FormState> {
  const profile = await getProfile();
  if (profile?.role !== "parent" || !profile.family_id) return { error: "Only parents can send requests." };
  const name = text(fd, "name");
  const website = text(fd, "website");
  if (!name) return { error: "Enter the program's name." };
  if (website && !safeLink(website)) return { error: "The link should start with https://" };

  const supabase = await createClient();
  const { error } = await supabase.from("guide_requests").insert({
    family_id: profile.family_id,
    requested_by: profile.id,
    name,
    website: website || null,
    note: text(fd, "note") || null,
  });
  if (error) return { error: "We couldn't send that. Please try again." };
  revalidatePath("/guide/ask");
  return { success: `Sent! Your advisor will look into ${name}.` };
}

export async function setRequestStatus(fd: FormData) {
  const profile = await getProfile();
  if (profile?.role !== "advisor") return;
  const status = text(fd, "status");
  if (!["new", "added", "declined"].includes(status)) return;
  const supabase = await createClient();
  await supabase.from("guide_requests").update({ status }).eq("id", text(fd, "id"));
  revalidatePath("/guide/requests");
  revalidatePath("/guide");
}
