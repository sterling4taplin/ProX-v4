import Link from "next/link";
import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { familyAthletes } from "@/lib/family-athletes";
import { sportTagLabel } from "@/lib/content";
import { embedUrl } from "@/lib/video";
import { ButtonLink, Card, Notice } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { toggleCompletion } from "../actions";

export default async function LessonPage({
  params,
  searchParams,
}: {
  params: Promise<{ lessonId: string }>;
  searchParams: Promise<{ athlete?: string }>;
}) {
  const [{ lessonId }, sp] = await Promise.all([params, searchParams]);
  const profile = await requireProfile();
  const supabase = await createClient();
  const { data: lesson } = await supabase
    .from("lessons")
    .select("id, title, module, video_url, minutes, sport, description")
    .eq("id", lessonId)
    .maybeSingle();
  if (!lesson) notFound();

  const embed = embedUrl(lesson.video_url);
  const { selected } = await familyAthletes(profile, sp.athlete);
  let isDone = false;
  if (selected) {
    const { data } = await supabase
      .from("lesson_completions")
      .select("id")
      .eq("lesson_id", lesson.id)
      .eq("athlete_id", selected.id)
      .maybeSingle();
    isDone = Boolean(data);
  }
  const back = selected && profile.role === "parent" ? `/iq?athlete=${selected.id}` : "/iq";

  return (
    <div className="space-y-4">
      <Link href={back} className="inline-flex min-h-tap items-center text-sm font-medium text-accent">
        ← ProX IQ
      </Link>

      <div className="aspect-video overflow-hidden rounded-2xl bg-hero">
        {embed ? (
          <iframe
            src={embed}
            title={lesson.title}
            className="h-full w-full"
            allow="encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
          />
        ) : (
          <p className="flex h-full items-center justify-center p-4 text-center text-white/80">This video link isn&apos;t working.</p>
        )}
      </div>

      <header>
        <p className="text-sm font-semibold text-muted">
          {[lesson.module, sportTagLabel(lesson.sport), lesson.minutes ? `${lesson.minutes} min` : null].filter(Boolean).join(" · ")}
        </p>
        <h1 className="mt-1 text-3xl">{lesson.title}</h1>
      </header>

      {lesson.description ? (
        <Card>
          <h2 className="text-lg">What to watch for</h2>
          <p className="mt-1 whitespace-pre-line">{lesson.description}</p>
        </Card>
      ) : null}

      {selected ? (
        <form action={toggleCompletion} className="space-y-2">
          <input type="hidden" name="lesson_id" value={lesson.id} />
          <input type="hidden" name="athlete_id" value={selected.id} />
          {isDone ? (
            <>
              <input type="hidden" name="done" value="1" />
              <Notice tone="success">
                ✓ Complete{profile.role === "parent" ? ` for ${selected.name}` : ""}. Nice work!
              </Notice>
              <SubmitButton variant="secondary" pendingText="Updating…">
                Mark as not done
              </SubmitButton>
            </>
          ) : (
            <SubmitButton pendingText="Saving…">
              Mark complete{profile.role === "parent" ? ` for ${selected.name}` : ""}
            </SubmitButton>
          )}
        </form>
      ) : null}

      {profile.role === "advisor" ? (
        <ButtonLink href={`/iq/${lesson.id}/edit`} variant="secondary">
          Edit lesson
        </ButtonLink>
      ) : null}
    </div>
  );
}
