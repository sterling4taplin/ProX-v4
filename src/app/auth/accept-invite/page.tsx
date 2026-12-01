"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Notice, Wordmark } from "@/components/ui";

/**
 * Athlete invite links land here. Supabase's standard invite email puts the
 * login details after a "#" in the address, which only the browser can read,
 * so this page signs the athlete in and sends them on to choose a password.
 */
export default function AcceptInvitePage() {
  const [problem, setProblem] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.slice(1));
    const accessToken = params.get("access_token");
    const refreshToken = params.get("refresh_token");

    const signIn = async () => {
      if (!accessToken || !refreshToken) return false;
      const { error } = await createClient().auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken,
      });
      return !error;
    };

    signIn().then((ok) => {
      if (ok) window.location.replace("/set-password");
      else setProblem(true);
    });
  }, []);

  return (
    <div className="flex min-h-dvh flex-col">
      <div className="bg-hero px-5 pb-10 pt-[calc(env(safe-area-inset-top)+2.5rem)] text-white">
        <div className="mx-auto max-w-md">
          <Wordmark dark className="text-4xl" />
        </div>
      </div>
      <main className="mx-auto -mt-5 w-full max-w-md flex-1 px-4 pb-10">
        <div className="rounded-2xl border border-line bg-card p-5 shadow-sm">
          {problem ? (
            <>
              <h1 className="mb-3 text-2xl">That invite link didn&apos;t work</h1>
              <Notice tone="error">
                It may have expired or already been used. Ask your parent to send a new invite, or use
                &quot;Forgot your password?&quot; on the sign-in page.
              </Notice>
              <Link href="/sign-in" className="mt-4 inline-block min-h-tap py-3 font-medium text-accent">
                Go to sign in
              </Link>
            </>
          ) : (
            <h1 className="text-2xl">Setting up your login…</h1>
          )}
        </div>
      </main>
    </div>
  );
}
