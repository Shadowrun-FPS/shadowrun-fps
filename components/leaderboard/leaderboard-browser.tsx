"use client";

import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { RefreshCw, X } from "lucide-react";
import Link from "next/link";
import { useSession } from "next-auth/react";

import { RankedLadderScope } from "@/components/leaderboard/ladder-switch";
import { LeaderboardPodium } from "@/components/leaderboard/leaderboard-podium";
import { LeaderboardRow } from "@/components/leaderboard/leaderboard-row";
import { LeaderboardTable } from "@/components/leaderboard/leaderboard-table";
import { PlayerNameSearch } from "@/components/leaderboard/player-name-search";
import { PlayerSheet } from "@/components/leaderboard/player-sheet";
import { RacePortrait } from "@/components/leaderboard/race-portrait";
import { RankTierMark } from "@/components/leaderboard/rank-tier-mark";
import { Button } from "@/components/ui/button";
import { PaginationControls } from "@/components/ui/pagination-controls";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { LocalDateTime } from "@/components/local-date-time";
import { RosterSizeSwitch, useRosterSelection } from "@/components/matches/roster-size-switch";
import {
  DEFAULT_LEADERBOARD_FILTERS,
  DEFAULT_LEADERBOARD_SORT,
  RANK_TIER_LABELS,
  RANK_TIER_ORDER,
  filterLeaderboardPlayers,
  getLeaderboardHighlights,
  namesMatch,
  sortLeaderboardPlayers,
} from "@/lib/leaderboard-stats";
import { ladderBoard } from "@/lib/ranked-ladder";
import { rankPlayersByRace, sortRaceLeaderboard } from "@/lib/player-race";
import {
  postedLeaderboardRosters,
  standingsForRoster,
} from "@/lib/roster-size";
import { rivalsOverviewHref } from "@/lib/rivals/links";
import { cn } from "@/lib/utils";
import { PLAYER_ID_PATTERN } from "@/lib/rivals/config";
import type {
  LeaderboardFilters,
  LeaderboardHighlightScope,
  LeaderboardPayload,
  LeaderboardRankTier,
  LeaderboardSort,
  LeaderboardSortKey,
  RankedRace,
} from "@/types";
import { RANKED_RACES } from "@/types";

const PLAYERS_PER_PAGE = 25;

interface LeaderboardBrowserProps {
  data: LeaderboardPayload;
  onRefresh: () => void;
  isRefreshing: boolean;
}

export function LeaderboardBrowser({
  data,
  onRefresh,
  isRefreshing,
}: LeaderboardBrowserProps) {
  const { data: session } = useSession();
  const highlightedName = session?.user?.nickname || session?.user?.name || null;
  const rosterLabels = useMemo(() => postedLeaderboardRosters(data), [data]);
  const { roster, setRoster, ladder } = useRosterSelection(rosterLabels);
  const board = useMemo(
    () => (roster ? standingsForRoster(data, roster) : ladderBoard(data, ladder)),
    [data, ladder, roster],
  );

  const [filters, setFilters] = useState<LeaderboardFilters>(
    DEFAULT_LEADERBOARD_FILTERS,
  );
  const deferredFilters = useDeferredValue(filters);
  const isUpdating = deferredFilters !== filters;
  const [sort, setSort] = useState<LeaderboardSort>(DEFAULT_LEADERBOARD_SORT);
  const [requestedPage, setRequestedPage] = useState(1);
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);
  const [highlightScope, setHighlightScope] =
    useState<LeaderboardHighlightScope>("season");
  const listTopRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setRequestedPage(1);
  }, [roster]);

  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get("player");
    if (!requested || !PLAYER_ID_PATTERN.test(requested)) return;
    const playerId = requested.toLowerCase();
    const known =
      board.players.some((player) => player.id === playerId) ||
      board.unlistedPlayers.some((player) => player.id === playerId);
    if (known) setSelectedPlayerId(playerId);
  }, [board.players, board.unlistedPlayers]);

  const highlights = useMemo(
    () =>
      getLeaderboardHighlights(board.players, board.matches, highlightScope),
    [board.players, board.matches, highlightScope],
  );

  const filteredPlayers = useMemo(
    () => filterLeaderboardPlayers(board.players, deferredFilters),
    [board.players, deferredFilters],
  );
  const raceRanked = useMemo(() => {
    if (deferredFilters.race === "all") return null;
    const ranked = rankPlayersByRace(board.players, board.matches, deferredFilters.race);
    const allowed = new Set(filteredPlayers.map((player) => player.id));
    return sortRaceLeaderboard(
      ranked.filter((row) => allowed.has(row.player.id)),
      sort,
    );
  }, [board.matches, board.players, deferredFilters.race, filteredPlayers, sort]);
  const orderedPlayers = useMemo(
    () => (raceRanked ? [] : sortLeaderboardPlayers(filteredPlayers, sort)),
    [filteredPlayers, raceRanked, sort],
  );

  const listedCount = raceRanked ? raceRanked.length : orderedPlayers.length;
  const pageCount = Math.max(1, Math.ceil(listedCount / PLAYERS_PER_PAGE));
  const currentPage = Math.min(requestedPage, pageCount);
  const pageStart = (currentPage - 1) * PLAYERS_PER_PAGE;
  const visiblePlayers = useMemo(
    () => orderedPlayers.slice(pageStart, pageStart + PLAYERS_PER_PAGE),
    [orderedPlayers, pageStart],
  );
  const visibleRaceRows = useMemo(
    () => raceRanked?.slice(pageStart, pageStart + PLAYERS_PER_PAGE) ?? null,
    [pageStart, raceRanked],
  );

  const selectedPlayer = useMemo(
    () =>
      board.players.find((player) => player.id === selectedPlayerId) ??
      board.unlistedPlayers.find((player) => player.id === selectedPlayerId) ??
      null,
    [board.players, board.unlistedPlayers, selectedPlayerId],
  );

  const hasActiveFilters = useMemo(
    () =>
      filters.query !== DEFAULT_LEADERBOARD_FILTERS.query ||
      filters.tier !== DEFAULT_LEADERBOARD_FILTERS.tier ||
      filters.race !== DEFAULT_LEADERBOARD_FILTERS.race,
    [filters.query, filters.tier, filters.race],
  );

  const handlePageChange = useCallback((nextPage: number) => {
    setRequestedPage(nextPage);
    listTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  const updateFilter = useCallback(
    <Key extends keyof LeaderboardFilters>(
      key: Key,
      value: LeaderboardFilters[Key],
    ) => {
      setFilters((current) => ({ ...current, [key]: value }));
      setRequestedPage(1);
      if (key === "race") {
        setSort(
          value === "all"
            ? DEFAULT_LEADERBOARD_SORT
            : { key: "maps", direction: "desc" },
        );
      }
    },
    [],
  );

  const resetFilters = useCallback(() => {
    setFilters(DEFAULT_LEADERBOARD_FILTERS);
    setSort(DEFAULT_LEADERBOARD_SORT);
    setRequestedPage(1);
  }, []);

  const handleSort = useCallback((key: LeaderboardSortKey) => {
    setSort((current) => {
      if (current.key === key) {
        return {
          key,
          direction: current.direction === "asc" ? "desc" : "asc",
        };
      }
      return {
        key,
        direction: key === "rank" ? "asc" : "desc",
      };
    });
    setRequestedPage(1);
  }, []);

  const selectPlayer = useCallback((playerId: string) => {
    setSelectedPlayerId(playerId);
  }, []);

  const visibleCount = visibleRaceRows?.length ?? visiblePlayers.length;
  const rangedLabel =
    listedCount > 0
      ? `Showing ${pageStart + 1}–${pageStart + visibleCount} of ${listedCount} players`
      : "0 players found";

  return (
    <RankedLadderScope ladder={ladder} roster={roster ?? undefined}>
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <RosterSizeSwitch labels={rosterLabels} value={roster} onChange={setRoster} />
        <div className="flex flex-col items-end gap-1">
          <div className="flex gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href={rivalsOverviewHref(null, ladder, roster)}>Rivals</Link>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onRefresh}
              disabled={isRefreshing}
            >
              <RefreshCw
                aria-hidden="true"
                size={12}
                style={{ width: 12, height: 12 }}
                className={cn(isRefreshing && "animate-spin motion-reduce:animate-none")}
              />
              Refresh
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Updated <LocalDateTime iso={data.updatedAt} />
          </p>
        </div>
      </div>

      <LeaderboardPodium
        highlights={highlights}
        scope={highlightScope}
        onScopeChange={setHighlightScope}
        onSelectPlayer={selectPlayer}
        highlightedName={highlightedName}
      />

      <div className="flex flex-wrap items-center gap-2">
        <PlayerNameSearch
          id="leaderboard-search"
          value={filters.query}
          onChange={(query) => updateFilter("query", query)}
          players={board.players}
          onSelectPlayer={selectPlayer}
          maxLength={32}
          className="basis-full sm:basis-auto"
        />
        <Select
          value={filters.tier}
          onValueChange={(value) =>
            updateFilter("tier", value as LeaderboardRankTier | "all")
          }
        >
          <SelectTrigger
            id="leaderboard-tier"
            aria-label="Rank tier"
            className="h-10 min-h-10 w-[8.5rem] shrink-0 rounded-lg border-input/80 bg-background/80 px-3 text-base sm:w-[11.5rem] md:text-sm"
          >
            <SelectValue placeholder="All tiers" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All tiers</SelectItem>
            {RANK_TIER_ORDER.map((tier) => (
              <SelectItem key={tier} value={tier}>
                <span className="flex items-center gap-2">
                  <RankTierMark tier={tier} size={20} />
                  {RANK_TIER_LABELS[tier]}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={filters.race}
          onValueChange={(value) => updateFilter("race", value as RankedRace | "all")}
        >
          <SelectTrigger
            id="leaderboard-race"
            aria-label="Race"
            className="h-10 min-h-10 w-[8.5rem] shrink-0 rounded-lg border-input/80 bg-background/80 px-3 text-base sm:w-[11.5rem] md:text-sm"
          >
            <SelectValue placeholder="All races" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All races</SelectItem>
            {RANKED_RACES.map((race) => (
              <SelectItem key={race} value={race}>
                <span className="flex items-center gap-2">
                  <RacePortrait race={race} team={0} size={20} alt="" />
                  {race}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {filters.race !== "all" ? (
        <p className="text-xs text-muted-foreground">
          {filters.race} standings use maps, then win rate, then K/D. Elo is not tracked per race.
        </p>
      ) : null}

      <div
        ref={listTopRef}
        className="flex min-h-[2.25rem] items-center justify-between gap-2 text-sm text-muted-foreground"
      >
        <span aria-live="polite">{rangedLabel}</span>
        {hasActiveFilters ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={resetFilters}
            className="gap-1"
          >
            <X aria-hidden="true" />
            Clear
          </Button>
        ) : null}
      </div>

      {listedCount > 0 ? (
        <div
          className={cn(
            "space-y-2 transition-opacity",
            isUpdating && "opacity-60",
          )}
        >
          {visibleRaceRows
            ? visibleRaceRows.map((row) => (
                <LeaderboardRow
                  key={row.player.id}
                  player={row.player}
                  raceRow={row}
                  race={deferredFilters.race === "all" ? undefined : deferredFilters.race}
                  isHighlighted={namesMatch(row.player.name, highlightedName)}
                  onSelect={selectPlayer}
                />
              ))
            : visiblePlayers.map((player) => (
                <LeaderboardRow
                  key={player.id}
                  player={player}
                  isHighlighted={namesMatch(player.name, highlightedName)}
                  onSelect={selectPlayer}
                />
              ))}
          <LeaderboardTable
            players={visiblePlayers}
            raceRows={visibleRaceRows ?? undefined}
            race={deferredFilters.race === "all" ? undefined : deferredFilters.race}
            sort={sort}
            onSort={handleSort}
            onSelectPlayer={selectPlayer}
            highlightedName={highlightedName}
          />
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-border px-4 py-12 text-center text-sm text-muted-foreground">
          {filters.race === "all"
            ? "No players match those filters."
            : `No players have a recorded ${filters.race} game in this view.`}
        </div>
      )}

      <PaginationControls
        page={currentPage}
        pageCount={pageCount}
        onPageChange={handlePageChange}
        className="pt-2"
      />

      <PlayerSheet
        player={selectedPlayer}
        players={[...board.players, ...board.unlistedPlayers]}
        matches={board.matches}
        history={data}
        open={selectedPlayerId !== null}
        showRank={
          selectedPlayer
            ? !board.unlistedPlayers.some((player) => player.id === selectedPlayer.id)
            : true
        }
        onOpenChange={(open) => {
          if (!open) {
            setSelectedPlayerId(null);
            const url = new URL(window.location.href);
            if (url.searchParams.has("player")) {
              url.searchParams.delete("player");
              window.history.replaceState(
                null,
                "",
                `${url.pathname}${url.search}${url.hash}`,
              );
            }
          }
        }}
      />
    </div>
    </RankedLadderScope>
  );
}
