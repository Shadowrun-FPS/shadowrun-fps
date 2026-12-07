import { memo } from "react";

import { RacePortrait } from "@/components/leaderboard/race-portrait";
import { knownRaces } from "@/lib/player-race";
import type { RankedTeamId } from "@/types";

interface RaceMarkProps {
  race: string;
  team: RankedTeamId;
  size?: number;
}

/** Headshot only. Null when the text is not a known race. */
export const RaceHeadshot = memo(function RaceHeadshot({ race, team, size = 20 }: RaceMarkProps) {
  const races = knownRaces(race);
  if (races.length === 0) return null;

  return (
    <span className="inline-flex shrink-0 items-center gap-1">
      {races.map((name) => (
        <RacePortrait key={name} race={name} team={team} size={size} />
      ))}
    </span>
  );
});

/** Race word. Unknown text is shown as written. */
export const RaceName = memo(function RaceName({ race }: { race: string }) {
  const races = knownRaces(race);
  return (
    <span className="shrink-0 text-xs text-muted-foreground">
      {races.length > 0 ? races.join(", ") : race}
    </span>
  );
});

/** Thumbnail and race name for a match seat. Unknown text stays as text. */
export const RaceMark = memo(function RaceMark({ race, team, size = 20 }: RaceMarkProps) {
  const races = knownRaces(race);
  if (races.length === 0) {
    return <RaceName race={race} />;
  }

  return (
    <span className="inline-flex min-w-0 shrink-0 items-center gap-1">
      <RaceHeadshot race={race} team={team} size={size} />
      <RaceName race={race} />
    </span>
  );
});
