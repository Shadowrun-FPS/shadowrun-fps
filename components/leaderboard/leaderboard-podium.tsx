"use client";

import { memo, useEffect, useRef, useState, type UIEvent } from "react";

import { PlayerIdentity } from "@/components/leaderboard/rank-tier-mark";
import { MIN_RANKED_GAMES, namesMatch } from "@/lib/leaderboard-stats";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { cn } from "@/lib/utils";
import type {
  LeaderboardHighlight,
  LeaderboardHighlightScope,
} from "@/types";

const SCOPE_OPTIONS: {
  id: LeaderboardHighlightScope;
  label: string;
}[] = [
  { id: "season", label: "Last 30 days" },
  { id: "career", label: "Career" },
];

interface LeaderboardPodiumProps {
  highlights: LeaderboardHighlight[];
  scope: LeaderboardHighlightScope;
  /** Which games the cards count, such as "4v4 · last 30 days". */
  caption: string;
  onScopeChange: (scope: LeaderboardHighlightScope) => void;
  onSelectPlayer: (playerId: string) => void;
  highlightedName?: string | null;
}

/** Highlight cards, with the time range switch that also drives the standings below. */
export const LeaderboardPodium = memo(function LeaderboardPodium({
  highlights,
  scope,
  caption,
  onScopeChange,
  onSelectPlayer,
  highlightedName,
}: LeaderboardPodiumProps) {
  // The card the phone carousel is resting on. Desktop shows all cards alike.
  const [activeIndex, setActiveIndex] = useState(0);
  const listRef = useRef<HTMLOListElement>(null);

  useEffect(() => {
    setActiveIndex(0);
    listRef.current?.scrollTo({ left: 0, behavior: "instant" });
  }, [scope]);

  const handleScroll = (event: UIEvent<HTMLOListElement>) => {
    const list = event.currentTarget;
    const cards = Array.from(list.children) as HTMLElement[];
    if (cards.length === 0) return;
    // The last card can never reach the left edge, so the end of the row is its turn.
    if (list.scrollLeft + list.clientWidth >= list.scrollWidth - 2) {
      setActiveIndex(cards.length - 1);
      return;
    }
    const distance = (card: HTMLElement) =>
      Math.abs(card.offsetLeft - cards[0].offsetLeft - list.scrollLeft);
    let nearest = 0;
    cards.forEach((card, index) => {
      if (distance(card) < distance(cards[nearest])) nearest = index;
    });
    setActiveIndex(nearest);
  };

  return (
    <section className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex flex-wrap items-baseline gap-x-2 text-xs text-muted-foreground">
          <span className="font-medium uppercase tracking-wider">Highlights</span>
          <span>{caption}</span>
        </p>
        <div
          role="group"
          aria-label="Time range"
          className="inline-flex rounded-lg border border-border/70 bg-background/60 p-0.5"
        >
          {SCOPE_OPTIONS.map((option) => {
            const isActive = scope === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => onScopeChange(option.id)}
                aria-pressed={isActive}
                className={cn(
                  "rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isActive
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {highlights.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
          {scope === "season"
            ? `No one has played ${MIN_RANKED_GAMES} games here in the last 30 days.`
            : `No one has played ${MIN_RANKED_GAMES} games here yet.`}
        </p>
      ) : (
        <ol
          ref={listRef}
          onScroll={handleScroll}
          className="flex snap-x snap-mandatory items-stretch gap-2 overflow-x-auto pb-1 [scrollbar-width:none] md:grid md:grid-cols-3 md:overflow-visible md:pb-0 [&::-webkit-scrollbar]:hidden">
          {highlights.map((highlight, index) => {
            const isHighlighted = namesMatch(
              highlight.player.name,
              highlightedName,
            );

            return (
              <li
                key={`${scope}-${highlight.id}`}
                className="w-[78%] min-w-0 shrink-0 snap-start sm:w-[45%] md:w-auto"
              >
                <button
                  type="button"
                  onClick={() => onSelectPlayer(highlight.player.id)}
                  className={cn(
                    "flex h-full min-h-[5.75rem] w-full flex-col gap-1 rounded-xl border border-border bg-muted/40 px-4 py-3 text-left transition-[transform,background-color,border-color] duration-200 hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none",
                    index === activeIndex
                      ? "max-md:border-primary/50 max-md:bg-primary/10"
                      : "max-md:scale-[0.96]",
                    isHighlighted && "ring-2 ring-primary/40",
                  )}
                >
                  <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    {highlight.label}
                  </span>
                  <PlayerIdentity
                    name={highlight.player.name}
                    tier={highlight.player.tier}
                    markSize={32}
                    nameClassName="text-lg font-semibold tracking-tight"
                  />
                  <span
                    className={cn(
                      "mt-auto flex min-h-[1.25rem] items-baseline gap-x-2 tabular-nums",
                      highlight.id === "most_improved" ||
                        highlight.id === "peak_elo"
                        ? "justify-between"
                        : "justify-end text-right",
                    )}
                  >
                    {(highlight.id === "most_improved" ||
                      highlight.id === "peak_elo") &&
                    highlight.detail ? (
                      <span className="text-xs text-muted-foreground">
                        {highlight.detail}
                      </span>
                    ) : null}
                    <span
                      className={cn(
                        "text-sm font-semibold text-foreground md:text-base",
                        (highlight.id === "most_improved" ||
                          highlight.id === "peak_elo") &&
                          !highlight.detail &&
                          "ml-auto",
                      )}
                    >
                      <AnimatedNumber value={highlight.value} />
                    </span>
                    {highlight.id !== "most_improved" &&
                    highlight.id !== "peak_elo" &&
                    highlight.detail ? (
                      <span className="text-xs text-muted-foreground">
                        {highlight.detail}
                      </span>
                    ) : null}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      )}
      {highlights.length > 1 ? (
        <div aria-hidden="true" className="flex justify-center gap-1.5 md:hidden">
          {highlights.map((highlight, index) => (
            <span
              key={highlight.id}
              className={cn(
                "h-1.5 rounded-full transition-all duration-200 motion-reduce:transition-none",
                index === activeIndex ? "w-4 bg-primary" : "w-1.5 bg-muted-foreground/40",
              )}
            />
          ))}
        </div>
      ) : null}
    </section>
  );
});
