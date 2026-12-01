"use client";

import Link from "next/link";
import { useActionState } from "react";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { signIn } from "../actions";
import { Field, Notice } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";

function LinkProblem() {
  const params = useSearchParams();
  if (params.get("error") !== "link") return null;
  return (
    <div className="mb-4">
      <Notice tone="error">That link didn&apos;t finish signing you in. If you just confirmed your email, it&apos;s confirmed: sign in below. Otherwise the link may have expired, so try again or reset your password.</Notice>
    </div>
  );
}

export default function SignInPage() {
  const [state, action] = useActionState(signIn, undefined);
  return (
    <>
      <h1 className="mb-4 text-2xl">Sign in</h1>
      <Suspense>
        <LinkProblem />
      </Suspense>
      <form action={action} className="space-y-4">
        <Field label="Email" name="email" type="email" autoComplete="email" inputMode="email" required />
        <Field label="Password" name="password" type="password" autoComplete="current-password" required />
        {state?.error ? <Notice tone="error">{state.error}</Notice> : null}
        <SubmitButton pendingText="Signing in…">Sign in</SubmitButton>
      </form>
      <div className="mt-5 space-y-1 text-center text-sm">
        <p>
          <Link href="/forgot-password" className="inline-block min-h-tap py-3 font-medium text-accent">
            Forgot your password?
          </Link>
        </p>
        <p className="text-muted">
          New parent?{" "}
          <Link href="/sign-up" className="inline-block min-h-tap py-3 font-medium text-accent">
            Create a family account
          </Link>
        </p>
        <p className="text-muted">Athletes: use the invite link your parent sent you.</p>
      </div>
    </>
  );
}
