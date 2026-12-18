"use client";

import { AnimatedNumber } from "@/components/ui/animated-number";
import {
  formatBonus,
  formatElo,
  formatKd,
  formatPercent,
  formatStatAverage,
  perStatsMatch,
} from "@/lib/leaderboard-stats";
import type { LeaderboardPlayer } from "@/types";

export function Headline({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub: string;
}) {
  return (
    <div className="min-w-0 px-3 first:pl-0 last:pr-0">
      <p className="text-[0.65rem] font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 text-2xl font-semibold leading-none tabular-nums">
        <AnimatedNumber value={value} />
      </p>
      <p className="mt-1.5 truncate text-xs tabular-nums text-muted-foreground">{sub}</p>
    </div>
  );
}

export function StatGroup({
  title,
  rows,
}: {
  title: string;
  rows: readonly (readonly [label: string, value: string])[];
}) {
  return (
    <div>
      <h4 className="text-xs font-medium text-muted-foreground">{title}</h4>
      <dl className="mt-1 divide-y divide-border/50">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-baseline justify-between gap-3 py-1.5">
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="text-sm font-semibold tabular-nums">
              <AnimatedNumber value={value} />
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/**
 * Career numbers with a hierarchy: Elo, win rate and K/D lead, everything else
 * is grouped into plain label/value lists instead of a wall of equal tiles.
 */
export function CareerStats({ career }: { career: LeaderboardPlayer }) {
  const peakElo = career.peakElo ?? career.elo;
  const avgBonus =
    career.avgBonus ?? perStatsMatch(career.totals.scoreboardBonus, career.statsMatches);
  const avgResurrects =
    career.avgResurrects ?? perStatsMatch(career.totals.resurrects, career.statsMatches);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-3 divide-x divide-border/60">
        <Headline
          label="Peak Elo"
          value={formatElo(peakElo)}
          sub={peakElo > career.elo ? `${formatElo(peakElo - career.elo)} above now` : "Current high"}
        />
        <Headline
          label="Win %"
          value={formatPercent(career.winRate)}
          sub={`${career.wins}–${career.losses} W/L`}
        />
        <Headline
          label="K/D"
          value={formatKd(career.kd)}
          sub={`${formatPercent(career.accuracy)} accuracy`}
        />
      </div>

      <StatGroup
        title="Combat"
        rows={[
          ["Avg kills", formatStatAverage(career.avgKills)],
          ["Peak kills", career.peakKills == null ? "—" : String(career.peakKills)],
          ["Avg resurrects", formatStatAverage(avgResurrects)],
        ]}
      />
      <StatGroup
        title="Bonus"
        rows={[
          ["Avg per match", formatBonus(avgBonus)],
          ["Peak", formatBonus(career.peakBonus)],
          ["Avg per round", formatBonus(career.avgBonusPerRound)],
        ]}
      />
      <StatGroup
        title="Friendly fire"
        rows={[
          ["Total", formatBonus(career.totals.friendlyFireTotal)],
          ["Peak", formatBonus(career.peakFriendlyFire)],
        ]}
      />
    </div>
  );
}
