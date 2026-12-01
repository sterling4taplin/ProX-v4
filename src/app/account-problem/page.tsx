import { signOut } from "@/app/(auth)/actions";
import { Notice, Wordmark } from "@/components/ui";

export default function AccountProblemPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <div className="bg-hero px-5 pb-10 pt-[calc(env(safe-area-inset-top)+2.5rem)] text-white">
        <div className="mx-auto max-w-md">
          <Wordmark dark className="text-4xl" />
        </div>
      </div>
      <main className="mx-auto -mt-5 w-full max-w-md flex-1 px-4 pb-10">
        <div className="space-y-4 rounded-2xl border border-line bg-card p-5 shadow-sm">
          <h1 className="text-2xl">We couldn&apos;t load your account</h1>
          <Notice tone="error">
            You&apos;re signed in, but your ProX profile didn&apos;t load. This is a problem on our side,
            not something you did. Please contact ProX support.
          </Notice>
          <form action={signOut}>
            <button
              type="submit"
              className="min-h-tap w-full rounded-xl border border-line bg-card px-4 font-semibold text-ink"
            >
              Sign out
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
