"use client";

import { useActionState } from "react";
import { saveMyGoals } from "../actions";
import { Notice, TextAreaField } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";

/** Athletes can edit their own goals (the only field they can change). */
export function MyGoalsForm({ athleteId, goals }: { athleteId: string; goals: string }) {
  const [state, action] = useActionState(saveMyGoals, undefined);
  return (
    <form action={action} className="mt-2 space-y-3">
      <input type="hidden" name="athlete_id" value={athleteId} />
      <TextAreaField
        label="What are you working toward?"
        name="goals"
        defaultValue={goals}
        placeholder="e.g. Make varsity, improve my left hand"
        required
      />
      {state?.error ? <Notice tone="error">{state.error}</Notice> : null}
      {state?.success ? <Notice tone="success">{state.success}</Notice> : null}
      <SubmitButton pendingText="Saving…" variant="secondary">
        Save my goals
      </SubmitButton>
    </form>
  );
}
