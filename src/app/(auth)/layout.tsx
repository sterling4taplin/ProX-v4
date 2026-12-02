import { Wordmark } from "@/components/ui";
import { preloadIntroLogo } from "@/lib/introLogo";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  // Download the intro logo while the person signs in, so it plays right away.
  preloadIntroLogo();
  return (
    <div className="flex min-h-dvh flex-col">
      <div className="bg-hero px-5 pb-10 pt-[calc(env(safe-area-inset-top)+2.5rem)] text-white">
        <div className="mx-auto max-w-md">
          <Wordmark size="lg" />
          <p className="mt-3 text-white/80">
            Your family&apos;s <span className="text-highlight">neutral</span> basketball advisor.
          </p>
        </div>
      </div>
      <main className="mx-auto -mt-5 w-full max-w-md flex-1 px-4 pb-10">
        <div className="rounded-2xl border border-line bg-card p-5 shadow-sm">{children}</div>
      </main>
    </div>
  );
}
