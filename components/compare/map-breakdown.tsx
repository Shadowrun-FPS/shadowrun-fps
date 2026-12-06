import {
  CompareLabelHead,
  ComparePlayerHead,
  CompareRowLabel,
  CompareTableFrame,
  ShareBar,
} from "@/components/compare/compare-table";
import type { CompareMapRow, PlayerSample } from "@/types/compare";

function score(wins: number, losses: number): string {
  return `${wins}–${losses}`;
}

function winShare(row: CompareMapRow | undefined): number | null {
  if (!row) return null;
  const decisive = row.wins + row.losses;
  if (decisive <= 0) return null;
  return row.wins / decisive;
}

export function MapBreakdown({
  players,
  names,
  onSelectPlayer,
}: {
  players: PlayerSample[];
  names: ReadonlyMap<string, string>;
  onSelectPlayer?: (playerId: string) => void;
}) {
  const maps = [...new Set(players.flatMap((sample) => sample.maps.map((row) => row.map)))].sort((left, right) =>
    left.localeCompare(right),
  );
  if (maps.length === 0) return null;
  const compactNames = players.length >= 3;

  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-lg font-semibold tracking-tight">Maps</h2>
        <p className="text-sm text-muted-foreground">Wins and losses on each map in this sample.</p>
      </div>
      <CompareTableFrame>
        <thead>
          <tr className="text-left">
            <CompareLabelHead>Map</CompareLabelHead>
            {players.map((sample) => {
              const name = names.get(sample.playerId) ?? "Player";
              return (
                <ComparePlayerHead
                  key={sample.playerId}
                  name={name}
                  compact={compactNames}
                  onSelect={onSelectPlayer ? () => onSelectPlayer(sample.playerId) : undefined}
                />
              );
            })}
          </tr>
        </thead>
        <tbody>
          {maps.map((map) => (
            <tr key={map} className="border-t border-border/40">
              <CompareRowLabel>{map}</CompareRowLabel>
              {players.map((sample, index) => {
                const row = sample.maps.find((item) => item.map === map);
                const share = winShare(row);
                return (
                  <td key={sample.playerId} className="px-1.5 py-2 md:px-3 md:py-2.5">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="min-w-0 break-words text-xs font-semibold tabular-nums md:text-sm">
                        {row ? score(row.wins, row.losses) : "—"}
                      </span>
                      {share != null ? <ShareBar index={index} value={share} /> : null}
                    </div>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </CompareTableFrame>
    </section>
  );
}
