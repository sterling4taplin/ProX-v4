import Link from "next/link";
import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { loadGameContext } from "@/lib/games-data";
import { sportName } from "@/lib/athletes";
import {
  basketballAverages,
  formatPct,
  one,
  resultLabel,
  schoolYearLabel,
  schoolYearOf,
  simpleSummary,
  type Game,
} from "@/lib/games";
import { shortDate, todayInAppZone } from "@/lib/months";
import { ButtonLink, Card, HeroPanel, Notice } from "@/components/ui";

export default async function StatsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ sport?: string; year?: string; saved?: string }>;
}) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const profile = await requireProfile();
  const { athlete, sports, teams, games } = await loadGameContext(id);
  if (!athlete) notFound();
  const isParent = profile.role === "parent";

  // Sport filter: sports that have games (primary first), defaulting to the first one.
  const sportsWithGames = sports.filter((s) => games.some((g) => g.sport_id === s.id));
  const sport = sportsWithGames.find((s) => s.id === sp.sport) ?? sportsWithGames[0];
  const sportGames = sport ? games.filter((g) => g.sport_id === sport.id) : [];

  // School year filter (Aug–Jul)
  const currentYear = schoolYearOf(todayInAppZone());
  const years = [...new Set([currentYear, ...sportGames.map((g) => schoolYearOf(g.date))])].sort((a, b) => b - a);
  const year = years.includes(Number(sp.year)) ? Number(sp.year) : currentYear;
  const seasonGames = sportGames.filter((g) => schoolYearOf(g.date) === year);
  const isBasketball = sport?.sport === "basketball";
  const teamName = (teamId: string | null) => teams.find((t) => t.id === teamId)?.name ?? "No team";
  const href = (o: { sport?: string; year?: number }) =>
    `/athletes/${id}/games?sport=${o.sport ?? sport?.id ?? ""}&year=${o.year ?? year}`;

  // Per-team groups for the season
  const teamGroups = [...new Set(seasonGames.map((g) => g.team_id))].map((teamId) => ({
    label: teamName(teamId),
    games: seasonGames.filter((g) => g.team_id === teamId),
  }));

  return (
    <div className="space-y-4">
      <Link href={`/athletes/${id}`} className="inline-flex min-h-tap items-center text-sm font-medium text-accent">
        ← {athlete.name}&apos;s profile
      </Link>

      <HeroPanel>
        <p className="text-sm font-semibold uppercase tracking-wide text-highlight">Game stats</p>
        <h1 className="mt-1 text-3xl text-white">{athlete.name}</h1>
        <p className="mt-2 text-white/80">
          {sport ? `${sportName(sport)} · ${schoolYearLabel(year)} season` : "No games logged yet"}
        </p>
      </HeroPanel>

      {sp.saved ? <Notice tone="success">Game saved.</Notice> : null}
      {isParent ? <ButtonLink href={`/athletes/${id}/games/new`}>+ Log a game</ButtonLink> : null}

      {sportsWithGames.length > 1 ? (
        <div className="flex flex-wrap gap-2" aria-label="Choose sport">
          {sportsWithGames.map((s) => (
            <Chip key={s.id} href={href({ sport: s.id, year: currentYear })} active={s.id === sport?.id}>
              {sportName(s)}
            </Chip>
          ))}
        </div>
      ) : null}
      {years.length > 1 ? (
        <div className="flex flex-wrap gap-2" aria-label="Choose season">
          {years.map((y) => (
            <Chip key={y} href={href({ year: y })} active={y === year}>
              {schoolYearLabel(y)}
            </Chip>
          ))}
        </div>
      ) : null}

      {!sport ? (
        <Card>
          <p className="text-muted">
            {isParent ? "Log the first game and averages will appear here." : "No games have been logged yet."}
          </p>
        </Card>
      ) : seasonGames.length === 0 ? (
        <Card>
          <p className="text-muted">No {sportName(sport)} games in the {schoolYearLabel(year)} season yet.</p>
        </Card>
      ) : isBasketball ? (
        <BasketballTables
          rows={[
            { label: "Season", games: seasonGames },
            ...(teamGroups.length > 1 ? teamGroups : []),
            ...(seasonGames.length > 5 ? [{ label: "Last 5", games: seasonGames.slice(0, 5) }] : []),
          ]}
        />
      ) : (
        <SimpleTable
          rows={[
            { label: "Season", games: seasonGames },
            ...(teamGroups.length > 1 ? teamGroups : []),
          ]}
        />
      )}

      {seasonGames.length ? (
        <>
          <h2 className="pt-1 text-xl">Games</h2>
          <ul className="space-y-2">
            {seasonGames.map((g) => (
              <li key={g.id}>
                <GameRow game={g} team={teamName(g.team_id)} basketball={isBasketball} editHref={isParent ? `/athletes/${id}/games/${g.id}/edit` : null} />
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </div>
  );
}

function Chip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "true" : undefined}
      className={`inline-flex min-h-tap items-center rounded-full border px-4 text-sm font-semibold ${
        active ? "border-accent bg-accent text-white" : "border-line bg-card text-ink"
      }`}
    >
      {children}
    </Link>
  );
}

function BasketballTables({ rows }: { rows: { label: string; games: Game[] }[] }) {
  const stats = rows.map((r) => ({ label: r.label, a: basketballAverages(r.games) }));
  const season = stats[0].a;
  return (
    <>
      <div className="grid grid-cols-3 gap-2">
        {[
          { label: "PPG", value: one(season.ppg) },
          { label: "RPG", value: one(season.rpg) },
          { label: "APG", value: one(season.apg) },
          { label: "FG%", value: formatPct(season.fgPct) },
          { label: "3P%", value: formatPct(season.tpPct) },
          { label: "FT%", value: formatPct(season.ftPct) },
        ].map((t) => (
          <Card key={t.label} className="p-3 text-center">
            <p className="text-xs font-semibold text-muted">{t.label}</p>
            <p className="font-heading text-2xl">{t.value}</p>
          </Card>
        ))}
      </div>

      <Card className="overflow-x-auto p-0">
        <table className="w-full min-w-[560px] whitespace-nowrap text-sm">
          <thead>
            <tr className="border-b border-line text-left text-xs text-muted">
              <th className="p-3 font-semibold">Averages</th>
              {["GP", "W–L", "PTS", "REB", "AST", "STL", "TOV", "FG%", "3P%", "FT%", "MIN"].map((h) => (
                <th key={h} className="p-3 text-right font-semibold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {stats.map(({ label, a }) => (
              <tr key={label} className="border-b border-line last:border-0">
                <th className="p-3 text-left font-medium">{label}</th>
                <td className="p-3 text-right">{a.gp}</td>
                <td className="p-3 text-right">{a.record}</td>
                <td className="p-3 text-right">{one(a.ppg)}</td>
                <td className="p-3 text-right">{one(a.rpg)}</td>
                <td className="p-3 text-right">{one(a.apg)}</td>
                <td className="p-3 text-right">{one(a.spg)}</td>
                <td className="p-3 text-right">{one(a.topg)}</td>
                <td className="p-3 text-right">{formatPct(a.fgPct)}</td>
                <td className="p-3 text-right">{formatPct(a.tpPct)}</td>
                <td className="p-3 text-right">{formatPct(a.ftPct)}</td>
                <td className="p-3 text-right">{a.mpg === null ? "—" : one(a.mpg)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <p className="text-xs text-muted">Shooting percentages use season totals (made ÷ attempted). Swipe the table sideways to see more.</p>
    </>
  );
}

function SimpleTable({ rows }: { rows: { label: string; games: Game[] }[] }) {
  return (
    <Card className="p-0">
      <table className="w-full whitespace-nowrap text-sm">
        <thead>
          <tr className="border-b border-line text-left text-xs text-muted">
            <th className="p-3 font-semibold">Summary</th>
            {["GP", "Record", "Starts", "Avg min"].map((h) => (
              <th key={h} className="p-3 text-right font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ label, games }) => {
            const s = simpleSummary(games);
            return (
              <tr key={label} className="border-b border-line last:border-0">
                <th className="p-3 text-left font-medium">{label}</th>
                <td className="p-3 text-right">{s.gp}</td>
                <td className="p-3 text-right">{s.record}</td>
                <td className="p-3 text-right">{s.starts}</td>
                <td className="p-3 text-right">{s.avgMinutes === null ? "—" : one(s.avgMinutes)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Card>
  );
}

function GameRow({ game: g, team, basketball, editHref }: { game: Game; team: string; basketball: boolean; editHref: string | null }) {
  const body = (
    <div className="rounded-2xl border border-line bg-card p-3">
      <div className="flex items-baseline justify-between gap-2">
        <p className="font-medium">vs {g.opponent}</p>
        <p
          className={`text-sm font-semibold ${
            g.result === "W" ? "text-success" : g.result === "L" ? "text-danger" : "text-muted"
          }`}
        >
          {resultLabel(g)}
        </p>
      </div>
      <p className="text-sm text-muted">
        {shortDate(g.date)} · {team}
        {g.started ? " · Started" : ""}
        {g.minutes_played !== null ? ` · ${g.minutes_played} min` : ""}
      </p>
      {basketball ? (
        <p className="mt-1 text-sm">
          <strong>{g.pts}</strong> pts · {g.reb} reb · {g.ast} ast · {g.stl} stl · {g.tov} tov · FG {g.fgm}/{g.fga} · 3P {g.tpm}/{g.tpa} · FT {g.ftm}/{g.fta}
        </p>
      ) : null}
      {g.note ? <p className="mt-1 text-sm text-muted">{g.note}</p> : null}
    </div>
  );
  return editHref ? (
    <Link href={editHref} className="block" aria-label={`Edit game vs ${g.opponent}`}>
      {body}
    </Link>
  ) : (
    body
  );
}
