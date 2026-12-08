import { memo } from "react";
import Image from "next/image";

import { racePortraitSrc } from "@/lib/player-race";
import { RANKED_TEAM_LABELS } from "@/lib/leaderboard-stats";
import type { RankedRace, RankedTeamId } from "@/types";

interface RacePortraitProps {
  race: RankedRace;
  team: RankedTeamId;
  /** Display size in pixels. */
  size?: number;
  /** Replaces the faction label. An empty string keeps the image decorative. */
  alt?: string;
}

/** Faction headshot for a race. RNA and Lineage each have their own set. */
export const RacePortrait = memo(function RacePortrait({
  race,
  team,
  size = 28,
  alt,
}: RacePortraitProps) {
  const label = alt === undefined ? `${RANKED_TEAM_LABELS[team]} ${race}` : alt;

  return (
    <Image
      src={racePortraitSrc(race, team)}
      alt={label}
      width={size}
      height={size}
      loading="lazy"
      className="shrink-0 rounded-full object-cover"
      style={{ width: size, height: size }}
    />
  );
});
