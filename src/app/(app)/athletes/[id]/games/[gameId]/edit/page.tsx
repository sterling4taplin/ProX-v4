import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { loadGameContext } from "@/lib/games-data";
import { deleteGame } from "@/app/(app)/games/actions";
import { GameForm } from "../../GameForm";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";

export default async function EditGamePage({ params }: { params: Promise<{ id: string; gameId: string }> }) {
  const { id, gameId } = await params;
  const profile = await requireProfile();
  if (profile.role !== "parent") redirect(`/athletes/${id}/games`);
  const { athlete, sports, teams, games } = await loadGameContext(id);
  const game = games.find((g) => g.id === gameId);
  if (!athlete || !game) notFound();

  return (
    <div className="space-y-4">
      <Link href={`/athletes/${id}/games`} className="inline-flex min-h-tap items-center text-sm font-medium text-accent">
        ← {athlete.name}&apos;s stats
      </Link>
      <h1 className="text-3xl">Edit game</h1>
      <GameForm athleteId={id} sports={sports} teams={teams} game={game} />
      <form action={deleteGame}>
        <input type="hidden" name="athlete_id" value={id} />
        <input type="hidden" name="game_id" value={game.id} />
        <ConfirmSubmit message="Delete this game? Its stats will be removed from all averages." className="min-h-tap w-full rounded-xl font-semibold text-danger">
          Delete this game
        </ConfirmSubmit>
      </form>
    </div>
  );
}
