"use client";

import { useActionState } from "react";
import { setPassword } from "@/app/(auth)/actions";
import { Field, Notice } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";

export function SetPasswordForm() {
  const [state, action] = useActionState(setPassword, undefined);
  return (
    <form action={action} className="space-y-4">
      <Field label="New password" name="password" type="password" autoComplete="new-password" minLength={8} hint="At least 8 characters." required />
      <Field label="Type it again" name="confirm" type="password" autoComplete="new-password" minLength={8} required />
      {state?.error ? <Notice tone="error">{state.error}</Notice> : null}
      <SubmitButton pendingText="Saving…">Save password</SubmitButton>
    </form>
  );
}
