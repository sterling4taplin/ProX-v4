"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { embedUrl } from "@/lib/video";
import { SPORT_TAGS } from "@/lib/content";
import type { FormState } from "@/app/(auth)/actions";

const text = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();

export async function saveLesson(_prev: FormState, fd: FormData): Promise<FormState> {
  const profile = await getProfile();
  if (profile?.role !== "advisor") return { error: "Only the advisor can edit lessons." };

  const id = text(fd, "id");
  const title = text(fd, "title");
  const moduleName = text(fd, "module");
  const videoUrl = text(fd, "video_url");
  const sport = text(fd, "sport");
  const minutesRaw = text(fd, "minutes");
  const orderRaw = text(fd, "sort_order");

  if (!title) return { error: "Enter a title." };
  if (!moduleName) return { error: "Enter a module, e.g. Offense or Mindset." };
  if (!embedUrl(videoUrl)) {
    return { error: "Paste a YouTube or Vimeo link (for example https://youtu.be/… or https://vimeo.com/…)." };
  }
  if (sport && !SPORT_TAGS.some((s) => s.value === sport)) return { error: "Choose a sport." };
  const minutes = minutesRaw === "" ? null : Number(minutesRaw);
  if (minutes !== null && (!Number.isInteger(minutes) || minutes < 0 || minutes > 300)) {
    return { error: "Minutes should be a whole number." };
  }
  const sortOrder = orderRaw === "" ? 0 : Number(orderRaw);
  if (!Number.isInteger(sortOrder)) return { error: "Order should be a whole number." };

  const row = {
    title,
    module: moduleName,
    video_url: videoUrl,
    sport: sport || null,
    minutes,
    sort_order: sortOrder,
    description: text(fd, "description") || null,
  };
  const supabase = await createClient();
  const { error } = id
    ? await supabase.from("lessons").update(row).eq("id", id)
    : await supabase.from("lessons").insert(row);
  if (error) return { error: "We couldn't save that lesson. Please try again." };

  revalidatePath("/iq");
  redirect("/iq?saved=1");
}

export async function deleteLesson(fd: FormData) {
  const profile = await getProfile();
  if (profile?.role !== "advisor") return;
  const supabase = await createClient();
  await supabase.from("lessons").delete().eq("id", text(fd, "id"));
  revalidatePath("/iq");
  redirect("/iq");
}

/** Mark a lesson done / not done for an athlete (parent or the athlete). */
export async function toggleCompletion(fd: FormData) {
  const profile = await getProfile();
  if (!profile || profile.role === "advisor") return;
  const lessonId = text(fd, "lesson_id");
  const athleteId = text(fd, "athlete_id");
  const supabase = await createClient();
  if (fd.get("done") === "1") {
    await supabase.from("lesson_completions").delete().eq("lesson_id", lessonId).eq("athlete_id", athleteId);
  } else {
    await supabase.from("lesson_completions").insert({ lesson_id: lessonId, athlete_id: athleteId });
  }
  revalidatePath("/iq");
  revalidatePath(`/iq/${lessonId}`);
}
