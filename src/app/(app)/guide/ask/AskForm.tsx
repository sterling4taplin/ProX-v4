"use client";

import { useActionState, useEffect, useRef } from "react";
import { askAboutProgram } from "../actions";
import { Field, Notice, TextAreaField } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";

export function AskForm() {
  const [state, action] = useActionState(askAboutProgram, undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.success) ref.current?.reset();
  }, [state]);
  return (
    <form ref={ref} action={action} className="space-y-4 rounded-2xl border border-line bg-card p-4">
      <Field label="Program name" name="name" placeholder="e.g. Summer Shooting Camp" autoComplete="off" required />
      <Field label="Website (optional)" name="website" inputMode="url" placeholder="https://…" />
      <TextAreaField label="What do you want to know? (optional)" name="note" placeholder="e.g. Is it worth $600 for a 13-year-old guard?" />
      {state?.error ? <Notice tone="error">{state.error}</Notice> : null}
      {state?.success ? <Notice tone="success">{state.success}</Notice> : null}
      <SubmitButton pendingText="Sending…">Send to my advisor</SubmitButton>
    </form>
  );
}
