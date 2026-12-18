"use client";

import { memo, useState, type ReactNode } from "react";

import { useHeldHeight } from "@/hooks/use-held-height";
import { cn } from "@/lib/utils";
import type { RankedMatchSeries } from "@/types";

import { MapBanner } from "./map-banner";
import { Scoreboard } from "./scoreboard";

interface SeriesGameTabsProps {
  series: RankedMatchSeries;
  initialGameId?: string | null;
  onSelectPlayer?: (playerId: string) => void;
  selectablePlayerIds?: ReadonlySet<string>;
  /** The player whose page this is. Their row is highlighted. */
  focusedPlayerId?: string;
  /** Makes names links, keyed by player id. */
  playerPaths?: Readonly<Record<string, string>>;
  showEloChange?: boolean;
  /** Puts a picture of the game's map above its scoreboard. */
  showMapBanner?: boolean;
  /** Shown in that banner, under the date. */
  bannerDetails?: ReactNode;
}

/** Game switcher for a best-of-three series. A single game skips the tabs. */
export const SeriesGameTabs = memo(function SeriesGameTabs({
  series,
  initialGameId,
  onSelectPlayer,
  selectablePlayerIds,
  focusedPlayerId,
  playerPaths,
  showEloChange,
  showMapBanner = false,
  bannerDetails,
}: SeriesGameTabsProps) {
  const initialIndex = Math.max(
    0,
    series.games.findIndex((game) => game.id === initialGameId),
  );
  const [activeGameIndex, setActiveGameIndex] = useState(initialIndex);
  // null until the user switches games, so the first render does not animate.
  const [direction, setDirection] = useState<"next" | "prev" | null>(null);
  const activeGame = series.games[activeGameIndex] ?? series.games[0];
  // A game's banner and scoreboard are replaced together, so hold their height.
  const { ref: tabsRef, hold: holdHeight } = useHeldHeight<HTMLDivElement>(activeGameIndex);

  if (!activeGame) return null;

  const gameView = (
    <>
      {showMapBanner ? (
        <MapBanner
          mapName={activeGame.mapName}
          image={activeGame.mapImage}
          mode={activeGame.mode}
          finishedAt={activeGame.finishedAt}
        >
          {bannerDetails}
        </MapBanner>
      ) : null}
      <Scoreboard
        game={activeGame}
        onSelectPlayer={onSelectPlayer}
        selectablePlayerIds={selectablePlayerIds}
        focusedPlayerId={focusedPlayerId}
        playerPaths={playerPaths}
        showEloChange={showEloChange}
      />
    </>
  );

  if (series.games.length < 2) {
    return <div className="space-y-3">{gameView}</div>;
  }

  return (
    <div ref={tabsRef} className="space-y-3">
      <div
        role="tablist"
        aria-label="Games in this series"
        className="flex flex-wrap gap-2"
      >
        {series.games.map((game, gameIndex) => {
          const isActive = gameIndex === activeGameIndex;
          return (
            <button
              key={game.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => {
                if (gameIndex === activeGameIndex) return;
                holdHeight();
                setDirection(gameIndex > activeGameIndex ? "next" : "prev");
                setActiveGameIndex(gameIndex);
              }}
              className={cn(
                "min-h-[2.5rem] flex-1 rounded-md border px-3 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:flex-none",
                isActive
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-secondary/50 text-muted-foreground hover:text-foreground",
              )}
            >
              Game {game.gameNumber}
              <span className="ml-2 text-xs opacity-80">
                {game.mapName}{" "}
                <span className="ml-0.5 tabular-nums">
                  {game.score[1]}–{game.score[0]}
                </span>
              </span>
            </button>
          );
        })}
      </div>
      <div
        key={activeGame.id}
        className={cn(
          "space-y-3",
          direction &&
            "animate-in fade-in duration-300 motion-reduce:animate-none",
          direction === "next" && "slide-in-from-right-6",
          direction === "prev" && "slide-in-from-left-6",
        )}
      >
        {gameView}
      </div>
    </div>
  );
});
