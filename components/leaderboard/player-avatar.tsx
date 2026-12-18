"use client";

import { memo, useState } from "react";

import { RankTierMark } from "@/components/leaderboard/tier-mark";
import { cn } from "@/lib/utils";
import type { LeaderboardRankTier } from "@/types";

interface PlayerAvatarProps {
  name: string;
  /** Avatar image URL. null (or a URL that fails to load) shows an initial instead. */
  src: string | null;
  tier?: LeaderboardRankTier;
  /** Display size in pixels. */
  size?: number;
  className?: string;
}

function initialOf(name: string): string {
  const first = Array.from(name.trim())[0];
  return first ? first.toUpperCase() : "?";
}

/**
 * Round player avatar with the rank-tier emblem as a corner badge. The box is
 * a fixed size from the first paint, so rows do not shift when images load.
 */
export const PlayerAvatar = memo(function PlayerAvatar({
  name,
  src,
  tier,
  size = 36,
  className,
}: PlayerAvatarProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showImage = src !== null && failedSrc !== src;
  const badgeSize = Math.max(14, Math.round(size * 0.5));

  return (
    <span
      className={cn("relative inline-flex shrink-0", className)}
      style={{ width: size, height: size }}
    >
      {showImage ? (
        // Plain <img>: avatar hosts are not known up front, so skip the image optimizer.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt=""
          width={size}
          height={size}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailedSrc(src)}
          className="h-full w-full rounded-full bg-muted object-cover"
        />
      ) : (
        <span
          aria-hidden="true"
          className="flex h-full w-full items-center justify-center rounded-full bg-muted font-semibold text-muted-foreground"
          style={{ fontSize: Math.round(size * 0.42) }}
        >
          {initialOf(name)}
        </span>
      )}
      {tier ? (
        <span className="absolute -bottom-1 -right-1 rounded-full bg-background p-px">
          <RankTierMark tier={tier} size={badgeSize} />
        </span>
      ) : null}
    </span>
  );
});
