import {
  CompareLabelHead,
  ComparePlayerHead,
  CompareRowLabel,
  CompareTableFrame,
} from "@/components/compare/compare-table";
import {
  formatBonus,
  formatKd,
  formatPercent,
  formatStatAverage,
} from "@/lib/leaderboard-stats";
import type { PlayerRaceBoard } from "@/lib/player-race";
import type { RaceBreakdown } from "@/types";

const METRICS: Array<{ label: string; read: (row: RaceBreakdown) => string }> = [
  { label: "Maps", read: (row) => row.maps.toLocaleString("en-US") },
  { label: "W/L", read: (row) => `${row.wins}–${row.losses}` },
  { label: "Win %", read: (row) => formatPercent(row.winRate) },
  { label: "K/D", read: (row) => formatKd(row.kd) },
  { label: "Accuracy", read: (row) => formatPercent(row.accuracy) },
  { label: "Avg kills", read: (row) => formatStatAverage(row.avgKills) },
  {
    label: "Peak kills",
    read: (row) => (row.peakKills == null ? "—" : row.peakKills.toLocaleString("en-US")),
  },
  { label: "Avg bonus $/match", read: (row) => formatBonus(row.avgBonus) },
  { label: "Peak bonus $", read: (row) => formatBonus(row.peakBonus) },
  { label: "Avg bonus $/round", read: (row) => formatBonus(row.avgBonusPerRound) },
  { label: "FF $", read: (row) => formatBonus(row.friendlyFire) },
  { label: "Peak FF $", read: (row) => formatBonus(row.peakFriendlyFire) },
  {
    label: "Resurrects",
    read: (row) => (row.resurrects == null ? "—" : row.resurrects.toLocaleString("en-US")),
  },
  { label: "Avg res", read: (row) => formatStatAverage(row.avgResurrects) },
];

export function CompareRaceBreakdown({
  boards,
  playerIds,
  names,
  onSelectPlayer,
}: {
  boards: PlayerRaceBoard[];
  playerIds: readonly string[];
  names: ReadonlyMap<string, string>;
  onSelectPlayer?: (playerId: string) => void;
}) {
  if (boards.length === 0 || playerIds.length === 0) return null;
  const compactNames = playerIds.length >= 3;

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold tracking-tight">Races</h2>
        <p className="text-sm text-muted-foreground">
          Each player’s record on races they brought in this comparison. A blank cell means they
          have no series of that race here.
        </p>
      </div>
      {boards.map((board) => (
        <div key={board.race} className="space-y-2">
          <h3 className="text-sm font-medium">{board.race}</h3>
          <CompareTableFrame>
            <thead>
              <tr className="text-left">
                <CompareLabelHead>Stat</CompareLabelHead>
                {playerIds.map((playerId) => {
                  const name = names.get(playerId) ?? "Player";
                  return (
                    <ComparePlayerHead
                      key={playerId}
                      name={name}
                      compact={compactNames}
                      onSelect={onSelectPlayer ? () => onSelectPlayer(playerId) : undefined}
                    />
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {METRICS.map((metric) => (
                <tr key={metric.label} className="border-t border-border/40">
                  <CompareRowLabel>{metric.label}</CompareRowLabel>
                  {playerIds.map((playerId) => {
                    const row = board.byPlayer.get(playerId);
                    return (
                      <td
                        key={playerId}
                        className="px-1.5 py-2 text-xs font-semibold tabular-nums md:px-3 md:py-2.5 md:text-sm"
                      >
                        {row ? metric.read(row) : "—"}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </CompareTableFrame>
        </div>
      ))}
    </section>
  );
}
