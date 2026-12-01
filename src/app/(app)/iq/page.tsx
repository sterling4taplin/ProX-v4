import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { familyAthletes } from "@/lib/family-athletes";
import { sportTagLabel } from "@/lib/content";
import { ButtonLink, Card, HeroPanel, Notice, PageTitle, ProgressBar, Tag } from "@/components/ui";

type Lesson = { id: string; title: string; module: string; minutes: number | null; sport: string | null; sort_order: number };

export default async function IqPage({ searchParams }: { searchParams: Promise<{ athlete?: string; saved?: string }> }) {
  const sp = await searchParams;
  const profile = await requireProfile();
  const supabase = await createClient();
  const { data } = await supabase
    .from("lessons")
    .select("id, title, module, minutes, sport, sort_order")
    .order("sort_order")
    .order("title");
  const lessons = (data ?? []) as Lesson[];

  // ---------------------------------------------------------------- advisor
  if (profile.role === "advisor") {
    return (
      <div className="space-y-4">
        <PageTitle sub="Video lessons families watch and mark complete.">ProX IQ</PageTitle>
        {sp.saved ? <Notice tone="success">Lesson saved.</Notice> : null}
        <ButtonLink href="/iq/new">+ Add a lesson</ButtonLink>
        {lessons.length === 0 ? (
          <Card>
            <p className="text-muted">No lessons yet. Add your first one: paste a YouTube or Vimeo link.</p>
          </Card>
        ) : (
          <ModuleList lessons={lessons} done={new Set()} hrefFor={(l) => `/iq/${l.id}`} showSport />
        )}
      </div>
    );
  }

  // ---------------------------------------------------------------- families
  const { athletes, selected } = await familyAthletes(profile, sp.athlete);
  if (!selected) {
    return (
      <div className="space-y-4">
        <PageTitle>ProX IQ</PageTitle>
        <Card>
          <p className="text-muted">Add an athlete in Family first, then their lessons appear here.</p>
        </Card>
      </div>
    );
  }

  const [{ data: sports }, { data: completions }] = await Promise.all([
    supabase.from("athlete_sports").select("sport").eq("athlete_id", selected.id),
    supabase.from("lesson_completions").select("lesson_id").eq("athlete_id", selected.id),
  ]);
  const mySports = new Set((sports ?? []).map((s) => s.sport));
  const done = new Set((completions ?? []).map((c) => c.lesson_id));
  const forMe = lessons.filter((l) => !l.sport || mySports.has(l.sport));
  const others = lessons.filter((l) => l.sport && !mySports.has(l.sport));
  const doneCount = forMe.filter((l) => done.has(l.id)).length;
  const isSelf = profile.role === "athlete";
  const hrefFor = (l: Lesson) => `/iq/${l.id}${isSelf ? "" : `?athlete=${selected.id}`}`;

  return (
    <div className="space-y-4">
      <HeroPanel>
        <p className="text-sm font-semibold uppercase tracking-wide text-highlight">ProX IQ</p>
        <h1 className="mt-1 text-3xl text-white">{isSelf ? "My lessons" : `${selected.name}'s lessons`}</h1>
        <p className="mt-2 text-white/85">
          {forMe.length ? `${doneCount} of ${forMe.length} complete` : "No lessons yet. Check back soon."}
        </p>
        {forMe.length ? (
          <div className="mt-3">
            <ProgressBar done={doneCount} goal={forMe.length} label="Lessons complete" />
          </div>
        ) : null}
      </HeroPanel>

      {athletes.length > 1 ? (
        <div className="flex flex-wrap gap-2" aria-label="Choose athlete">
          {athletes.map((a) => (
            <Link
              key={a.id}
              href={`/iq?athlete=${a.id}`}
              aria-current={a.id === selected.id ? "true" : undefined}
              className={`inline-flex min-h-tap items-center rounded-full border px-4 text-sm font-semibold ${
                a.id === selected.id ? "border-accent bg-accent text-white" : "border-line bg-card text-ink"
              }`}
            >
              {a.name}
            </Link>
          ))}
        </div>
      ) : null}

      {forMe.length ? <ModuleList lessons={forMe} done={done} hrefFor={hrefFor} /> : null}

      {others.length ? (
        <details className="rounded-2xl border border-line bg-card p-4">
          <summary className="flex min-h-tap cursor-pointer items-center font-semibold text-accent">
            Lessons for other sports ({others.length})
          </summary>
          <div className="mt-2">
            <ModuleList lessons={others} done={done} hrefFor={hrefFor} showSport />
          </div>
        </details>
      ) : null}
    </div>
  );
}

function ModuleList({
  lessons,
  done,
  hrefFor,
  showSport,
}: {
  lessons: Lesson[];
  done: Set<string>;
  hrefFor: (l: Lesson) => string;
  showSport?: boolean;
}) {
  const modules = [...new Set(lessons.map((l) => l.module))];
  return (
    <div className="space-y-4">
      {modules.map((m) => (
        <section key={m}>
          <h2 className="mb-2 text-xl">{m}</h2>
          <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card">
            {lessons
              .filter((l) => l.module === m)
              .map((l) => (
                <li key={l.id}>
                  <Link href={hrefFor(l)} className="flex min-h-tap items-center gap-3 px-4 py-3">
                    <span
                      aria-hidden
                      className={`flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                        done.has(l.id) ? "bg-success text-white" : "border border-line text-muted"
                      }`}
                    >
                      {done.has(l.id) ? "✓" : "▶"}
                    </span>
                    <span className="flex-1">
                      <span className="block font-medium">{l.title}</span>
                      <span className="block text-sm text-muted">
                        {[l.minutes ? `${l.minutes} min` : null, showSport ? sportTagLabel(l.sport) : null, done.has(l.id) ? "Complete" : null]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </span>
                    {!showSport && l.sport ? <Tag tone="muted">{sportTagLabel(l.sport)}</Tag> : null}
                  </Link>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
