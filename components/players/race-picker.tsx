"use client";

import { Headline, StatGroup } from "@/components/players/career-stats";
import { RacePortrait } from "@/components/leaderboard/race-portrait";
import {
  formatBonus,
  formatKd,
  formatPercent,
  formatStatAverage,
} from "@/lib/leaderboard-stats";
import { cn } from "@/lib/utils";
import type { RaceBreakdown, RankedRace } from "@/types";

export interface RaceOption {
  race: RankedRace;
  team: 0 | 1;
  /** Maps played, or null when the export has no race data for this player. */
  maps: number | null;
  /** Null when no listed game recorded this race, so there is nothing to open. */
  breakdown: RaceBreakdown | null;
}

/**
 * One card per race. Picking a card shows that race's numbers underneath, so
 * the page holds one set of race stats at a time instead of all four.
 */
export function RacePicker({
  options,
  selected,
  onSelect,
}: {
  options: RaceOption[];
  selected: RankedRace | null;
  onSelect: (race: RankedRace | null) => void;
}) {
  const detail = options.find((option) => option.race === selected)?.breakdown ?? null;

  return (
    <>
      <div role="group" aria-label="Races" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {options.map(({ race, team, maps, breakdown }) => {
          const active = race === selected;
          return (
            <button
              key={race}
              type="button"
              disabled={!breakdown}
              aria-pressed={active}
              onClick={() => onSelect(active ? null : race)}
              className={cn(
                "flex min-w-0 items-center gap-2.5 rounded-lg border px-3 py-2.5 text-left transition-[background-color,border-color,transform] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring enabled:active:scale-[0.98] disabled:opacity-50 motion-reduce:transition-none",
                active
                  ? "border-primary bg-primary/10"
                  : "border-border/80 enabled:hover:border-foreground/30 enabled:hover:bg-foreground/5",
              )}
            >
              <RacePortrait race={race} team={team} size={28} />
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium">{race}</span>
                <span className="block text-xs tabular-nums text-muted-foreground">
                  {maps === null ? "—" : `${maps.toLocaleString("en-US")} ${maps === 1 ? "map" : "maps"}`}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {detail ? <RaceDetail breakdown={detail} /> : null}
    </>
  );
}

function RaceDetail({ breakdown }: { breakdown: RaceBreakdown }) {
  const count = (value: number | null) =>
    value === null ? "—" : value.toLocaleString("en-US");

  return (
    <div className="space-y-5 pt-2">
      <div className="grid grid-cols-3 divide-x divide-border/60">
        <Headline
          label="Record"
          value={`${breakdown.wins}–${breakdown.losses}`}
          sub={`${breakdown.maps} ${breakdown.maps === 1 ? "game" : "games"}`}
        />
        <Headline label="Win %" value={formatPercent(breakdown.winRate)} sub="Decided games" />
        <Headline
          label="K/D"
          value={formatKd(breakdown.kd)}
          sub={`${formatPercent(breakdown.accuracy)} accuracy`}
        />
      </div>
      <StatGroup
        title="Combat"
        rows={[
          ["Avg kills", formatStatAverage(breakdown.avgKills)],
          ["Peak kills", count(breakdown.peakKills)],
          ["Resurrects", count(breakdown.resurrects)],
          ["Avg resurrects", formatStatAverage(breakdown.avgResurrects)],
        ]}
      />
      <StatGroup
        title="Bonus"
        rows={[
          ["Avg per match", formatBonus(breakdown.avgBonus)],
          ["Peak", formatBonus(breakdown.peakBonus)],
          ["Avg per round", formatBonus(breakdown.avgBonusPerRound)],
        ]}
      />
      <StatGroup
        title="Friendly fire"
        rows={[
          ["Total", formatBonus(breakdown.friendlyFire)],
          ["Peak", formatBonus(breakdown.peakFriendlyFire)],
        ]}
      />
    </div>
  );
}
