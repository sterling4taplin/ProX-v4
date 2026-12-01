import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { loadPlan } from "@/lib/plans";
import { isMonthKey, monthLabel } from "@/lib/months";
import { Notice } from "@/components/ui";
import { PlanEditor } from "./PlanEditor";

export default async function EditPlanPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; month: string }>;
  searchParams: Promise<{ saved?: string }>;
}) {
  const [{ id, month: monthKey }, { saved }] = await Promise.all([params, searchParams]);
  if (!isMonthKey(monthKey)) notFound();
  const profile = await requireProfile();
  if (profile.role !== "advisor") redirect(`/athletes/${id}/plans/${monthKey}`);

  const supabase = await createClient();
  const { data: athlete } = await supabase.from("athletes").select("id, name").eq("id", id).maybeSingle();
  if (!athlete) notFound();
  const { plan, assignments, sports, privateNotes } = await loadPlan(id, monthKey, profile.role);

  return (
    <div className="space-y-4">
      <Link href={`/athletes/${id}/plans/${monthKey}`} className="inline-flex min-h-tap items-center text-sm font-medium text-accent">
        ← Back to plan
      </Link>
      <header>
        <h1 className="text-3xl">{plan ? "Edit plan" : "New plan"}</h1>
        <p className="mt-1 text-muted">
          {athlete.name} · {monthLabel(monthKey)}
          {plan?.status === "published" ? " · Published" : " · Draft"}
        </p>
      </header>
      {saved ? <Notice tone="success">Saved.</Notice> : null}
      <PlanEditor
        // Remount with fresh data after each save.
        key={`${plan?.status}-${assignments.map((a) => a.id).join(",")}`}
        athleteId={id}
        monthKey={monthKey}
        plan={plan}
        assignments={assignments}
        sports={sports}
        privateNotes={privateNotes}
      />
    </div>
  );
}
