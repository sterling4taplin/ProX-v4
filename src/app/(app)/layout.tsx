import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { signOut } from "@/app/(auth)/actions";
import { TabBar } from "@/components/TabBar";
import { Wordmark } from "@/components/ui";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const profile = await requireProfile();

  return (
    <div className="min-h-dvh">
      <header
        className="sticky top-0 z-10 border-b border-line bg-card/95 backdrop-blur"
        style={{ paddingTop: "env(safe-area-inset-top)" }}
      >
        <div className="mx-auto flex h-14 max-w-xl items-center justify-between px-4">
          <Link href="/home" className="flex min-h-tap items-center">
            <Wordmark />
          </Link>
          <div className="flex items-center gap-1">
            {profile.role === "parent" ? (
              <Link href="/family" className="flex min-h-tap items-center px-3 text-sm font-medium text-accent">
                Family
              </Link>
            ) : null}
            <form action={signOut}>
              <button type="submit" className="min-h-tap px-3 text-sm font-medium text-muted">
                Sign out
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-xl px-4 pb-[calc(env(safe-area-inset-bottom)+88px)] pt-5">{children}</main>
      <TabBar />
    </div>
  );
}
