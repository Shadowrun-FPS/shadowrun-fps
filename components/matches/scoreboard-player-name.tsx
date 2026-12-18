"use client";

import { memo } from "react";
import Image from "next/image";
import Link from "next/link";

import { knownRaces, raceIconSrc } from "@/lib/player-race";
import { RANKED_TEAM_LABELS, formatEloChange } from "@/lib/leaderboard-stats";
import type { MatchScoreboardPlayer } from "@/types";

interface ScoreboardPlayerNameProps {
  player: MatchScoreboardPlayer;
  onSelectPlayer?: (playerId: string) => void;
  /** Makes the name a link instead. */
  href?: string;
  /** This is the player whose page is open. */
  focused?: boolean;
  showEloChange?: boolean;
}

/** In-game seat: small race icon, then the player name. */
export const ScoreboardPlayerName = memo(function ScoreboardPlayerName({
  player,
  onSelectPlayer,
  href,
  focused = false,
  showEloChange = false,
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
      <span className="scoreboard-ident">
        <span className="scoreboard-name" title={player.name}>
          {player.name}
        </span>
        {showEloChange && player.eloChange != null ? (
          <span
            className="scoreboard-elo"
            data-tone={player.eloChange > 0 ? "up" : player.eloChange < 0 ? "down" : undefined}
          >
            {formatEloChange(player.eloChange)}
            <span className="sr-only"> Elo</span>
          </span>
        ) : null}
      </span>
      <span className="sr-only">
        ({RANKED_TEAM_LABELS[player.team]}
        {focused ? ", this player" : ""})
      </span>
    </span>
  );

  if (href) {
    // Player pages are rendered per request, so none are fetched ahead.
    return (
      <Link href={href} prefetch={false} className="scoreboard-name-button">
        {content}
      </Link>
    );
  }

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
