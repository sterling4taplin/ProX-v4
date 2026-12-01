"use client";

import { useActionState, useState } from "react";
import { saveLesson } from "./actions";
import { SPORT_TAGS } from "@/lib/content";
import { embedUrl } from "@/lib/video";
import { Field, Notice, SelectField, TextAreaField } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";

export type LessonRow = {
  id: string;
  title: string;
  module: string;
  video_url: string | null;
  minutes: number | null;
  sort_order: number;
  sport: string | null;
  description: string | null;
};

export function LessonForm({ lesson, modules }: { lesson?: LessonRow; modules: string[] }) {
  const [state, action] = useActionState(saveLesson, undefined);
  const [url, setUrl] = useState(lesson?.video_url ?? "");
  const embed = embedUrl(url);

  return (
    <form action={action} className="space-y-4 rounded-2xl border border-line bg-card p-4">
      {lesson ? <input type="hidden" name="id" value={lesson.id} /> : null}
      <Field label="Title" name="title" defaultValue={lesson?.title ?? ""} placeholder="e.g. Reading the help defense" required />
      <Field
        label="Module"
        name="module"
        defaultValue={lesson?.module ?? ""}
        list="modules"
        placeholder="e.g. Offense, Defense, Mindset, Recruiting"
        hint="Lessons with the same module are grouped together."
        required
      />
      <datalist id="modules">
        {modules.map((m) => (
          <option key={m} value={m} />
        ))}
      </datalist>
      <SelectField label="Sport" name="sport" defaultValue={lesson?.sport ?? ""}>
        <option value="">All sports</option>
        {SPORT_TAGS.map((s) => (
          <option key={s.value} value={s.value}>
            {s.label}
          </option>
        ))}
      </SelectField>
      <Field
        label="Video link (YouTube or Vimeo)"
        name="video_url"
        value={url}
        onChange={(e) => setUrl(e.target.value)}
        placeholder="https://youtu.be/…"
        inputMode="url"
        autoComplete="off"
        hint="Tip: upload to YouTube as “Unlisted” so only people with the link can watch."
        required
      />
      {url ? (
        embed ? (
          <div className="aspect-video overflow-hidden rounded-xl bg-hero">
            <iframe src={embed} title="Preview" className="h-full w-full" allow="encrypted-media; picture-in-picture; fullscreen" />
          </div>
        ) : (
          <Notice tone="error">That doesn&apos;t look like a YouTube or Vimeo link yet.</Notice>
        )
      ) : null}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Length (min)" name="minutes" inputMode="numeric" defaultValue={lesson?.minutes?.toString() ?? ""} />
        <Field label="Order" name="sort_order" inputMode="numeric" defaultValue={lesson?.sort_order?.toString() ?? "0"} hint="Lower shows first." />
      </div>
      <TextAreaField label="What to watch for (optional)" name="description" defaultValue={lesson?.description ?? ""} />
      {state?.error ? <Notice tone="error">{state.error}</Notice> : null}
      <SubmitButton pendingText="Saving…">{lesson ? "Save lesson" : "Add lesson"}</SubmitButton>
    </form>
  );
}
