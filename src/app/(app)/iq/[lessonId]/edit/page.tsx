import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { deleteLesson } from "../../actions";
import { LessonForm, type LessonRow } from "../../LessonForm";

export default async function EditLessonPage({ params }: { params: Promise<{ lessonId: string }> }) {
  const { lessonId } = await params;
  const profile = await requireProfile();
  if (profile.role !== "advisor") redirect(`/iq/${lessonId}`);
  const supabase = await createClient();
  const [{ data: lesson }, { data: all }] = await Promise.all([
    supabase.from("lessons").select("id, title, module, video_url, minutes, sort_order, sport, description").eq("id", lessonId).maybeSingle(),
    supabase.from("lessons").select("module"),
  ]);
  if (!lesson) notFound();
  const modules = [...new Set((all ?? []).map((l) => l.module))].sort();
  return (
    <div className="space-y-4">
      <Link href={`/iq/${lessonId}`} className="inline-flex min-h-tap items-center text-sm font-medium text-accent">← Back to lesson</Link>
      <h1 className="text-3xl">Edit lesson</h1>
      <LessonForm lesson={lesson as LessonRow} modules={modules} />
      <form action={deleteLesson}>
        <input type="hidden" name="id" value={lesson.id} />
        <ConfirmSubmit message="Delete this lesson? Families' completions for it will be removed too." className="min-h-tap w-full rounded-xl font-semibold text-danger">
          Delete lesson
        </ConfirmSubmit>
      </form>
    </div>
  );
}
