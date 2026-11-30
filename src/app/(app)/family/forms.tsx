"use client";

import { useActionState, useEffect, useRef } from "react";
import { addAthlete, inviteAthlete } from "./actions";
import { Field, Notice } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";

export function AddAthleteForm() {
  const [state, action] = useActionState(addAthlete, undefined);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.success) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={action} className="space-y-4">
      <Field label="Athlete's name" name="name" autoComplete="off" required />
      <Field label="Birth year" name="birth_year" type="number" inputMode="numeric" placeholder="e.g. 2012" required />
      {state?.error ? <Notice tone="error">{state.error}</Notice> : null}
      {state?.success ? <Notice tone="success">{state.success}</Notice> : null}
      <SubmitButton pendingText="Adding…" variant="secondary">Add athlete</SubmitButton>
    </form>
  );
}

export function InviteForm({
  athleteId,
  athleteName,
  needsConfirm,
}: {
  athleteId: string;
  athleteName: string;
  needsConfirm: boolean;
}) {
  const [state, action] = useActionState(inviteAthlete, undefined);

  if (state?.success) return <Notice tone="success">{state.success}</Notice>;

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="athlete_id" value={athleteId} />
      <Field
        label={`Invite ${athleteName} by email`}
        name="email"
        type="email"
        inputMode="email"
        autoComplete="off"
        placeholder="athlete@email.com"
        required
      />
      {needsConfirm ? (
        <label className="flex min-h-tap items-center gap-3 text-sm">
          <input type="checkbox" name="confirm_13" className="size-5 accent-accent" required />
          <span>I confirm {athleteName} has already turned 13.</span>
        </label>
      ) : null}
      {state?.error ? <Notice tone="error">{state.error}</Notice> : null}
      <SubmitButton pendingText="Sending invite…">Send invite</SubmitButton>
    </form>
  );
}
