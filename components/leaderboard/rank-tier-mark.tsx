import { memo, type ReactNode } from "react";

import { PlayerAvatar } from "@/components/leaderboard/player-avatar";
import { RankTierMark } from "@/components/leaderboard/tier-mark";
import { cn } from "@/lib/utils";
import type { LeaderboardRankTier } from "@/types";

export { RankTierMark };

interface PlayerIdentityProps {
  name: string;
  tier?: LeaderboardRankTier;
  nameClassName?: string;
  className?: string;
  markSize?: number;
  /**
   * Avatar URL from the ranked export. Undefined keeps the tier mark alone
   * (the export has no avatars yet); a string or null switches to the avatar
   * with the tier emblem as a corner badge.
   */
  avatarUrl?: string | null;
  /** Sits after the tier mark and before the name. */
  beforeName?: ReactNode;
}

export const PlayerIdentity = memo(function PlayerIdentity({
  name,
  tier,
  nameClassName,
  className,
  markSize = 24,
  avatarUrl,
  beforeName,
}: PlayerIdentityProps) {
  return (
    <span className={cn("flex min-w-0 items-center gap-2", className)}>
      {avatarUrl !== undefined ? (
        <PlayerAvatar
          name={name}
          src={avatarUrl}
          tier={tier}
          size={Math.round(markSize * 1.5)}
        />
      ) : tier ? (
        <RankTierMark tier={tier} size={markSize} />
      ) : null}
      {beforeName}
      <span className={cn("min-w-0 truncate", nameClassName)}>{name}</span>
    </span>
  );
});
