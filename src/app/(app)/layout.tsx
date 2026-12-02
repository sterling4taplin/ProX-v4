import Image from "next/image";
import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { TabBar } from "@/components/TabBar";
import ProXIntro from "@/components/ProXIntro";
import { SignOutButton } from "@/components/SignOutButton";
import { introLogoProps, preloadIntroLogo } from "@/lib/introLogo";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const profile = await requireProfile();
  preloadIntroLogo();

  return (
    <ProXIntro userId={profile.id} logo={introLogoProps()}>
      <div className="min-h-dvh">
        <header
          className="sticky top-0 z-10 bg-hero"
          style={{ paddingTop: "env(safe-area-inset-top)" }}
        >
          <div className="mx-auto flex h-16 max-w-xl items-center justify-between px-4">
            <Link href="/home" className="flex min-h-tap items-center">
              {/* Official full PROX logo (1478 x 473), shown 145px wide on the black header */}
              <Image
                src="/brand/prox-logo.png"
                alt="ProX"
                width={1478}
                height={473}
                sizes="145px"
                priority
                className="h-auto max-h-[55px] w-[145px] object-contain"
              />
            </Link>
            <div className="flex items-center gap-1">
              {profile.role === "parent" ? (
                <Link href="/family" className="flex min-h-tap items-center px-3 text-sm font-medium text-highlight">
                  Family
                </Link>
              ) : null}
              <SignOutButton userId={profile.id} />
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-xl px-4 pb-[calc(env(safe-area-inset-bottom)+88px)] pt-5">{children}</main>
        <TabBar />
      </div>
    </ProXIntro>
  );
}
