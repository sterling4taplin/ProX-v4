import { redirect } from "next/navigation";
import { getProfile } from "@/lib/auth";
import { SetPasswordForm } from "./SetPasswordForm";
import { Wordmark } from "@/components/ui";

export default async function SetPasswordPage() {
  const profile = await getProfile();
  if (!profile) redirect("/sign-in?error=link");

  const welcome =
    profile.role === "athlete"
      ? `Welcome to ProX, ${profile.full_name?.split(" ")[0] ?? ""}! Choose a password so you can sign in.`
      : "Choose a new password for your ProX account.";

  return (
    <div className="flex min-h-dvh flex-col">
      <div className="bg-hero px-5 pb-10 pt-[calc(env(safe-area-inset-top)+2.5rem)] text-white">
        <div className="mx-auto max-w-md">
          <Wordmark dark className="text-4xl" />
        </div>
      </div>
      <main className="mx-auto -mt-5 w-full max-w-md flex-1 px-4 pb-10">
        <div className="rounded-2xl border border-line bg-card p-5 shadow-sm">
          <h1 className="mb-1 text-2xl">Set your password</h1>
          <p className="mb-4 text-sm text-muted">{welcome}</p>
          <p className="mb-4 text-sm text-muted">
            Signed in as <span className="font-medium text-ink">{profile.email}</span>
          </p>
          <SetPasswordForm />
        </div>
      </main>
    </div>
  );
}
