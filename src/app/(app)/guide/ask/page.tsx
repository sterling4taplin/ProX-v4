import Link from "next/link";
import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Tag } from "@/components/ui";
import { AskForm } from "./AskForm";

const STATUS = {
  new: { label: "Waiting", tone: "muted" },
  added: { label: "Added to guide", tone: "success" },
  declined: { label: "Not adding", tone: "warning" },
} as const;

export default async function AskPage() {
  const profile = await requireProfile();
  if (profile.role !== "parent") redirect("/guide");
  const supabase = await createClient();
  const { data: requests } = await supabase
    .from("guide_requests")
    .select("id, name, status, created_at")
    .order("created_at", { ascending: false });

  return (
    <div className="space-y-4">
      <Link href="/guide" className="inline-flex min-h-tap items-center text-sm font-medium text-accent">← Spending guide</Link>
      <header>
        <h1 className="text-3xl">Ask about a program</h1>
        <p className="mt-1 text-muted">Considering a club, camp, trainer or showcase? Your advisor will look into it and may add it to the guide.</p>
      </header>
      <AskForm />
      {requests?.length ? (
        <section>
          <h2 className="mb-2 text-xl">Your requests</h2>
          <ul className="divide-y divide-line rounded-2xl border border-line bg-card">
            {requests.map((r) => {
              const s = STATUS[r.status as keyof typeof STATUS] ?? STATUS.new;
              return (
                <li key={r.id} className="flex min-h-tap items-center justify-between gap-2 px-4 py-3">
                  <span className="font-medium">{r.name}</span>
                  <Tag tone={s.tone}>{s.label}</Tag>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
