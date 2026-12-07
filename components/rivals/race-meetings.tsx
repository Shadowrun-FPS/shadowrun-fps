import { RacePortrait } from "@/components/leaderboard/race-portrait";
import { StatCell } from "@/components/leaderboard/stat-cell";
import { formatKd, formatPercent } from "@/lib/leaderboard-stats";
import type { PlayerRaceBoard } from "@/lib/player-race";
import type { RaceBreakdown } from "@/types";

function recordLine(row: RaceBreakdown | undefined): string {
  if (!row) return "—";
  return `${row.wins}–${row.losses}`;
}

export function RaceMeetings({
  boards,
  playerIds,
  names,
}: {
  boards: PlayerRaceBoard[];
  playerIds: readonly string[];
  names: ReadonlyMap<string, string>;
}) {
  if (boards.length === 0) return null;

  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-lg font-semibold tracking-tight">Races in these meetings</h2>
        <p className="text-sm text-muted-foreground">
          How each player did on the race they brought. They can be different races in the same game.
        </p>
      </div>
      {boards.map((board) => (
        <div key={board.race} className="space-y-2">
          <h3 className="text-sm font-medium">{board.race}</h3>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {playerIds.map((playerId) => {
              const row = board.byPlayer.get(playerId);
              const name = names.get(playerId) ?? "Player";
              return (
                <div key={playerId} className="space-y-2 rounded-lg border border-border/60 p-3">
                  <p className="flex min-w-0 items-center gap-2 text-sm font-medium">
                    {row ? <RacePortrait race={board.race} team={row.team} size={22} /> : null}
                    <span className="truncate">{name}</span>
                  </p>
                  {row ? (
                    <div className="grid grid-cols-2 gap-2">
                      <StatCell label="Maps" value={row.maps.toLocaleString("en-US")} />
                      <StatCell label="W/L" value={recordLine(row)} />
                      <StatCell label="K/D" value={formatKd(row.kd)} />
                      <StatCell label="Accuracy" value={formatPercent(row.accuracy)} />
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      Did not play {board.race} in these meetings.
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </section>
  );
}
