"use client";

import { memo } from "react";
import Image from "next/image";

import { knownRaces, raceIconSrc } from "@/lib/player-race";
import { RANKED_TEAM_LABELS } from "@/lib/leaderboard-stats";
import type { MatchScoreboardPlayer } from "@/types";

interface ScoreboardPlayerNameProps {
  player: MatchScoreboardPlayer;
  onSelectPlayer?: (playerId: string) => void;
}

/** In-game seat: small race icon, then the player name. */
export const ScoreboardPlayerName = memo(function ScoreboardPlayerName({
  player,
  onSelectPlayer,
}: ScoreboardPlayerNameProps) {
  const races = player.race ? knownRaces(player.race) : [];
  const race = races.length === 1 ? races[0] : null;
  const mixed = races.length > 1;
  const marker = mixed ? "±" : "—";
  const markerLabel = mixed
    ? `Multiple races: ${races.join(", ")}`
    : "Race not recorded";

  const content = (
    <span className="scoreboard-player">
      <span className="scoreboard-portrait">
        {race ? (
          <Image
            src={raceIconSrc(race, player.team)}
            alt=""
            width={22}
            height={22}
          />
        ) : (
          <span role="img" aria-label={markerLabel} title={markerLabel}>
            {marker}
          </span>
        )}
      </span>
      <span className="scoreboard-name">{player.name}</span>
      <span className="sr-only">({RANKED_TEAM_LABELS[player.team]})</span>
    </span>
  );

  if (!onSelectPlayer) return content;

  return (
    <button
      type="button"
      onClick={() => onSelectPlayer(player.id)}
      className="scoreboard-name-button"
      aria-label={`View ${player.name} stats`}
    >
      {content}
    </button>
  );
});
