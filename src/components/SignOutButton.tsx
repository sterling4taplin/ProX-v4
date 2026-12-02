"use client";

import { signOut } from "@/app/(auth)/actions";
import { clearIntro } from "@/components/ProXIntro";

/** Header sign-out. Also resets the opening animation so it plays on the next sign-in. */
export function SignOutButton({ userId }: { userId: string }) {
  return (
    <form action={signOut} onSubmit={() => clearIntro(userId)}>
      <button type="submit" className="min-h-tap px-3 text-sm font-medium text-white/75">
        Sign out
      </button>
    </form>
  );
}
