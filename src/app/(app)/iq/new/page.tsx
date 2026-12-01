import Link from "next/link";
import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { LessonForm } from "../LessonForm";

export default async function NewLessonPage() {
  const profile = await requireProfile();
  if (profile.role !== "advisor") redirect("/iq");
  const supabase = await createClient();
  const { data } = await supabase.from("lessons").select("module");
  const modules = [...new Set((data ?? []).map((l) => l.module))].sort();
  return (
    <div className="space-y-4">
      <Link href="/iq" className="inline-flex min-h-tap items-center text-sm font-medium text-accent">← ProX IQ</Link>
      <h1 className="text-3xl">Add a lesson</h1>
      <LessonForm modules={modules} />
    </div>
  );
}
