"use client";

import Link from "next/link";
import { useActionState } from "react";
import { requestPasswordReset } from "../actions";
import { Field, Notice } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";

export default function ForgotPasswordPage() {
  const [state, action] = useActionState(requestPasswordReset, undefined);
  return (
    <>
      <h1 className="mb-1 text-2xl">Reset your password</h1>
      <p className="mb-4 text-sm text-muted">We&apos;ll email you a link to choose a new one.</p>
      {state?.success ? (
        <Notice tone="success">{state.success}</Notice>
      ) : (
        <form action={action} className="space-y-4">
          <Field label="Email" name="email" type="email" autoComplete="email" inputMode="email" required />
          {state?.error ? <Notice tone="error">{state.error}</Notice> : null}
          <SubmitButton pendingText="Sending…">Send reset link</SubmitButton>
        </form>
      )}
      <p className="mt-5 text-center text-sm">
        <Link href="/sign-in" className="inline-block min-h-tap py-3 font-medium text-accent">Back to sign in</Link>
      </p>
    </>
  );
}
