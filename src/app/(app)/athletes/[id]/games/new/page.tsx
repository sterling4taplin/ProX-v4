import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { loadGameContext } from "@/lib/games-data";
import { GameForm } from "../GameForm";

export default async function NewGamePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const profile = await requireProfile();
  if (profile.role !== "parent") redirect(`/athletes/${id}/games`);
  const { athlete, sports, teams } = await loadGameContext(id);
  if (!athlete) notFound();

  return (
    <div className="space-y-4">
      <Link href={`/athletes/${id}/games`} className="inline-flex min-h-tap items-center text-sm font-medium text-accent">
        ← {athlete.name}&apos;s stats
      </Link>
      <h1 className="text-3xl">Log a game</h1>
      <GameForm athleteId={id} sports={sports} teams={teams} />
    </div>
  );
}
