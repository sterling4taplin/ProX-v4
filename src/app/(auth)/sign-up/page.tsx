"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signUp } from "../actions";
import { Field, Notice } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";

export default function SignUpPage() {
  const [state, action] = useActionState(signUp, undefined);

  if (state?.success) {
    return (
      <>
        <h1 className="mb-4 text-2xl">Check your email</h1>
        <Notice tone="success">{state.success}</Notice>
        <p className="mt-4 text-sm text-muted">
          No email after a few minutes? Check spam, or{" "}
          <Link href="/sign-up" className="font-medium text-accent">try again</Link>.
        </p>
      </>
    );
  }

  return (
    <>
      <h1 className="mb-1 text-2xl">Create your family account</h1>
      <p className="mb-4 text-sm text-muted">For parents. You can invite your athlete (13+) after you sign up.</p>
      <form action={action} className="space-y-4">
        <Field label="Your name" name="full_name" autoComplete="name" required />
        <Field label="Email" name="email" type="email" autoComplete="email" inputMode="email" required />
        <Field
          label="Password"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          hint="At least 8 characters."
          required
        />
        {state?.error ? <Notice tone="error">{state.error}</Notice> : null}
        <SubmitButton pendingText="Creating account…">Create account</SubmitButton>
      </form>
      <p className="mt-5 text-center text-sm text-muted">
        Already have an account?{" "}
        <Link href="/sign-in" className="inline-block min-h-tap py-3 font-medium text-accent">Sign in</Link>
      </p>
    </>
  );
}
