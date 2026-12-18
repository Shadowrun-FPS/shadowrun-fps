"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { ChevronDown, Pin } from "lucide-react";

import { useLadderId, useRosterLabel } from "@/components/leaderboard/ladder-switch";

import { ResultPips } from "@/components/rivals/result-pips";
import { PlayerIdentity } from "@/components/leaderboard/rank-tier-mark";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatMatchDateTime } from "@/lib/match-date";
import { rivalryHref } from "@/lib/rivals/links";
import { formatSeriesScore, playerName, possessiveName } from "@/lib/rivals/pairs";
import type { FeaturedRival, RivalIndex, SeriesStreak } from "@/types/rivals";

const BADGE_TEXT = {
  main: "Main Rival",
  nemesis: "Nemesis",
  emerging: "Emerging",
} as const;

function streakText(streak: SeriesStreak): string {
  if (streak.kind === "none" || streak.length < 1) return "No current streak";
  const label = streak.kind === "win" ? "win" : "loss";
  return `${streak.length}-match ${label} streak`;
}

export function RivalCard({
  heading,
  featured,
  emptyText,
  note,
  index,
  viewerId,
  pinned,
  onTogglePin,
  viewerImage,
}: {
  heading: string;
  featured: FeaturedRival | null;
  emptyText: string;
  note?: string | null;
  index: RivalIndex;
  viewerId: string;
  pinned: boolean;
  onTogglePin?: (pairKey: string) => void;
  viewerImage?: string | null;
}) {
  const ladder = useLadderId();
  const rosterLabel = useRosterLabel();
  const opponent = featured ? index.players.get(featured.opponentId) : null;
  const [expanded, setExpanded] = useState(false);
  const detailsId = useId();

  return (
    <article className="flex h-full flex-col rounded-xl border border-border/60 bg-card p-4">
      <div className="flex items-start justify-between gap-2">
        <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          {heading}
        </h2>
        {featured ? (
          <div className="flex flex-wrap justify-end gap-1">
            {featured.badges.map((badge) => (
              <Badge key={badge} variant={badge === "nemesis" ? "destructive" : "secondary"}>
                {BADGE_TEXT[badge]}
              </Badge>
            ))}
          </div>
        ) : null}
      </div>

      {featured && opponent ? (
        <>
          <div className="mt-3 flex items-center justify-between gap-3">
            <PlayerIdentity
              name={opponent.name}
              tier={opponent.tier}
              nameClassName="text-base font-semibold"
            />
            <p className="text-2xl font-semibold tabular-nums tracking-tight">
              <span className="sr-only">
                Record from {possessiveName(playerName(index, viewerId))} side, {featured.recent.wins}{" "}
                {featured.recent.wins === 1 ? "win" : "wins"} and {featured.recent.losses}{" "}
                {featured.recent.losses === 1 ? "loss" : "losses"}.{" "}
              </span>
              <span aria-hidden="true">
                {formatSeriesScore(featured.recent.wins, featured.recent.losses)}
              </span>
            </p>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {featured.recent.meetings} meetings in the last 30 days
            {featured.recent.lastFinishedAt
              ? ` · Last meeting ${formatMatchDateTime(featured.recent.lastFinishedAt)}`
              : ""}
          </p>
          <ResultPips results={featured.recent.lastFive} className="mt-3" />
          {/* Streak and explanation tuck away until asked for; height animates and reverses mid-way. */}
          <div
            id={detailsId}
            className={cn(
              "grid transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
              expanded ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
            )}
          >
            <div
              className={cn(
                "min-h-0 overflow-hidden transition-[visibility] duration-300",
                expanded ? "visible" : "invisible",
              )}
            >
              <p className="mt-3 text-xs text-muted-foreground">{streakText(featured.streak)}</p>
              <p className="mt-2 text-sm leading-relaxed">{featured.explanation}</p>
              {featured.mutualMain ? (
                <p className="mt-2 text-sm font-medium">They are each other&apos;s Main Rival.</p>
              ) : null}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setExpanded((current) => !current)}
            aria-expanded={expanded}
            aria-controls={detailsId}
            className="mt-2 flex min-h-8 items-center gap-1 self-start rounded text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {expanded ? "Less" : "Why this rival?"}
            <ChevronDown
              aria-hidden="true"
              className={cn("h-3.5 w-3.5 transition-transform duration-300", expanded && "rotate-180")}
            />
          </button>
          {viewerImage ? (
            <span className="sr-only">Signed-in Discord avatar is shown on your own player chip.</span>
          ) : null}
          <div className="mt-auto flex flex-wrap gap-2 pt-3">
            <Button asChild size="sm">
              <Link href={rivalryHref(featured.pairKey, viewerId, ladder, rosterLabel)}>View rivalry</Link>
            </Button>
            {onTogglePin ? (
              <Button
                type="button"
                size="sm"
                variant={pinned ? "secondary" : "outline"}
                onClick={() => onTogglePin(featured.pairKey)}
                aria-pressed={pinned}
              >
                <Pin aria-hidden="true" />
                {pinned ? "Pinned" : "Pin"}
              </Button>
            ) : null}
          </div>
        </>
      ) : (
        <div className="mt-3 space-y-2">
          <p className="text-lg font-semibold tracking-tight">
            {heading === "Main Rival" ? "Rivalries developing" : "None yet"}
          </p>
          <p className="text-sm leading-relaxed text-muted-foreground">{emptyText}</p>
        </div>
      )}
      {note ? <p className="mt-3 text-sm text-muted-foreground">{note}</p> : null}
      <span className="sr-only">{playerName(index, viewerId)}</span>
    </article>
  );
}

export function ViewerChip({
  name,
  image,
}: {
  name: string;
  image?: string | null;
}) {
  if (!image) return null;
  return (
    <Avatar className="h-8 w-8">
      <AvatarImage src={image} alt="" />
      <AvatarFallback>{name.slice(0, 1)}</AvatarFallback>
    </Avatar>
  );
}
