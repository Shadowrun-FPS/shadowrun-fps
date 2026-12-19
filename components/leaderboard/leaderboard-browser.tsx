"use client";

import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { ArrowDownWideNarrow, X } from "lucide-react";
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
import { RefreshButton } from "@/components/ui/refresh-button";
import { PaginationControls } from "@/components/ui/pagination-controls";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { LocalDateTime } from "@/components/local-date-time";
import { useFlipList } from "@/hooks/use-flip-list";
import { RosterSizeSwitch, useRosterSelection } from "@/components/matches/roster-size-switch";
import {
  DEFAULT_LEADERBOARD_FILTERS,
  DEFAULT_LEADERBOARD_SORT,
  RANK_TIER_LABELS,
  MIN_RANKED_GAMES,
  RANK_TIER_ORDER,
  filterLeaderboardPlayers,
  getLeaderboardHighlights,
  leaderboardPlaces,
  namesMatch,
  recentMatches,
  recentRecords,
  sortLeaderboardPlayers,
  withRecentRecords,
} from "@/lib/leaderboard-stats";
import { ladderBoard, ladderLabel } from "@/lib/ranked-ladder";
import {
  boardFromSummary,
  highlightsFromSummary,
  ladderFromSummary,
  type LeaderboardSummary,
} from "@/lib/leaderboard-summary";
import { racePlaces, rankPlayersByRace, sortRaceLeaderboard } from "@/lib/player-race";
import {
  isAllRoster,
  ladderHoldingRoster,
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

/** Phones have no column headers, so they sort from a menu. Best comes first. */
const CAREER_SORTS: { key: LeaderboardSortKey; label: string }[] = [
  { key: "elo", label: "Elo" },
  { key: "wins", label: "Wins" },
  { key: "winRate", label: "Win %" },
  { key: "kd", label: "K/D" },
  { key: "matches", label: "Matches" },
];
const RACE_SORTS: typeof CAREER_SORTS = [
  { key: "maps", label: "Maps" },
  { key: "wins", label: "Wins" },
  { key: "winRate", label: "Win %" },
  { key: "kd", label: "K/D" },
];

interface LeaderboardBrowserProps {
  data: LeaderboardPayload;
  /** Set while `data` has no match history. Null once it does. */
  summary: LeaderboardSummary | null;
  historyFailed: boolean;
  onNeedHistory: () => void;
  onRefresh: () => void;
  isRefreshing: boolean;
}

export function LeaderboardBrowser({
  data,
  summary,
  historyFailed,
  onNeedHistory,
  onRefresh,
  isRefreshing,
}: LeaderboardBrowserProps) {
  const { data: session } = useSession();
  const highlightedName = session?.user?.nickname || session?.user?.name || null;
  const rosterLabels = useMemo(
    () => summary?.rosterLabels ?? postedLeaderboardRosters(data),
    [data, summary],
  );
  const { roster, setRoster, ladder } = useRosterSelection(rosterLabels);
  const board = useMemo(() => {
    if (!roster) return ladderBoard(data, ladder);
    return summary ? boardFromSummary(data, roster, summary) : standingsForRoster(data, roster);
  }, [data, ladder, roster, summary]);

  // Usually the size's own ladder; player sheets open on whichever rates it.
  const ratedLadder = !roster
    ? ladder
    : summary
      ? ladderFromSummary(summary, roster)
      : ladderHoldingRoster(data, roster);

  const [filters, setFilters] = useState<LeaderboardFilters>(
    DEFAULT_LEADERBOARD_FILTERS,
  );
  const deferredFilters = useDeferredValue(filters);
  const isUpdating = deferredFilters !== filters;
  const [sort, setSort] = useState<LeaderboardSort>(DEFAULT_LEADERBOARD_SORT);
  const [requestedPage, setRequestedPage] = useState(1);
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);
  // The time range for both the highlight cards and the standings.
  const [scope, setScope] = useState<LeaderboardHighlightScope>("season");
  const isCareer = scope === "career";
  // Before match history loads, the recent records come from the summary.
  const listPlayers = useMemo(() => {
    if (isCareer) return board.players;
    const records =
      summary && roster
        ? new Map(Object.entries(summary.recent[roster] ?? {}))
        : recentRecords(board.matches);
    return withRecentRecords(board.players, records);
  }, [board.matches, board.players, isCareer, roster, summary]);
  const listTopRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setRequestedPage(1);
  }, [roster, scope]);

  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get("player");
    if (!requested || !PLAYER_ID_PATTERN.test(requested)) return;
    const playerId = requested.toLowerCase();
    const known =
      board.players.some((player) => player.id === playerId) ||
      board.unlistedPlayers.some((player) => player.id === playerId);
    if (known) setSelectedPlayerId(playerId);
  }, [board.players, board.unlistedPlayers]);

  const highlights = useMemo(() => {
    const stored =
      summary && roster && scope === "season"
        ? highlightsFromSummary(summary, roster, board.players)
        : null;
    return stored ?? getLeaderboardHighlights(board.players, board.matches, scope);
  }, [board.players, board.matches, scope, roster, summary]);

  // Player sheets and the race filter are the parts that read match history.
  useEffect(() => {
    if (summary && (selectedPlayerId !== null || filters.race !== "all")) onNeedHistory();
  }, [filters.race, onNeedHistory, selectedPlayerId, summary]);
  const awaitingHistory = summary !== null && deferredFilters.race !== "all";

  // Race standings count maps as that race, so the minimum does not apply there.
  const minGames =
    sort.key === "winRate" && deferredFilters.race === "all"
      ? Math.max(deferredFilters.minMatches, MIN_RANKED_GAMES)
      : deferredFilters.minMatches;
  const filteredPlayers = useMemo(
    () => filterLeaderboardPlayers(listPlayers, { ...deferredFilters, minMatches: minGames }),
    [listPlayers, deferredFilters, minGames],
  );
  const raceStanding = useMemo(
    () =>
      deferredFilters.race === "all"
        ? null
        : rankPlayersByRace(
            listPlayers,
            isCareer ? board.matches : recentMatches(board.matches),
            deferredFilters.race,
          ),
    [board.matches, deferredFilters.race, isCareer, listPlayers],
  );
  const raceRanked = useMemo(() => {
    if (!raceStanding) return null;
    const allowed = new Set(filteredPlayers.map((player) => player.id));
    return sortRaceLeaderboard(
      raceStanding.filter((row) => allowed.has(row.player.id)),
      sort,
    );
  }, [filteredPlayers, raceStanding, sort]);
  // Counted before search and tier filters, so those never renumber anyone.
  const places = useMemo(
    () =>
      raceStanding
        ? racePlaces(raceStanding, sort.key)
        : leaderboardPlaces(
            listPlayers.filter((player) => player.matches >= minGames),
            sort.key,
          ),
    [listPlayers, minGames, raceStanding, sort.key],
  );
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
      return { key, direction: "desc" };
    });
    setRequestedPage(1);
  }, []);

  const selectSort = useCallback((key: string) => {
    setSort({ key: key as LeaderboardSortKey, direction: "desc" });
    setRequestedPage(1);
  }, []);

  const selectPlayer = useCallback((playerId: string) => {
    setSelectedPlayerId(playerId);
  }, []);

  const flipOrder = (visibleRaceRows ?? visiblePlayers)
    .map((entry) => ("player" in entry ? entry.player.id : entry.id))
    .join(",");
  const listRef = useFlipList<HTMLDivElement>(flipOrder);

  const visibleCount = visibleRaceRows?.length ?? visiblePlayers.length;

  // Says which games are being counted. Career records cover the whole ladder,
  // whatever the size tab. Recent and race figures count the tab's own games.
  const careerSpan = `Career, ${ratedLadder === "2v2" ? "2v2 and 3v3" : "4v4 and larger"}`;
  const tabGames =
    isAllRoster(roster) ? "all sizes" : roster === "2v2" ? "2v2 and 3v3" : (roster ?? "4v4");
  const recentSpan = `${tabGames === "all sizes" ? "All sizes" : tabGames} · last 30 days`;
  const highlightSpan = isCareer ? careerSpan : recentSpan;
  const tableSpan =
    filters.race === "all"
      ? sort.key === "winRate"
        ? `${highlightSpan} · ${MIN_RANKED_GAMES}+ games`
        : highlightSpan
      : isCareer
        ? `Career as ${filters.race}, ${tabGames}`
        : `As ${filters.race}, ${recentSpan}`;
  const rangedLabel = awaitingHistory
    ? historyFailed
      ? "Match history unavailable"
      : "Loading match history…"
    : listedCount > 0
      ? (
          <>
            <span className="max-md:sr-only">Showing </span>
            {`${pageStart + 1}–${pageStart + visibleCount} of ${listedCount} players`}
          </>
        )
      : "0 players found";

  return (
    <RankedLadderScope ladder={ratedLadder} roster={roster ?? undefined}>
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <RosterSizeSwitch labels={rosterLabels} value={roster} onChange={setRoster} />
        <div className="flex flex-col items-end gap-1">
          <div className="flex gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href={rivalsOverviewHref(null, ladder, roster)}>Rivals</Link>
            </Button>
            <RefreshButton onRefresh={onRefresh} isRefreshing={isRefreshing} label="Refresh" />
          </div>
          <p className="text-xs text-muted-foreground">
            Updated <LocalDateTime iso={data.updatedAt} />
          </p>
        </div>
      </div>

      <LeaderboardPodium
        highlights={highlights}
        scope={scope}
        caption={highlightSpan}
        onScopeChange={setScope}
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
          className="basis-full md:basis-auto"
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
            className="h-10 min-h-10 min-w-0 flex-1 rounded-lg border-input/80 bg-background/80 px-3 text-base md:w-[11.5rem] md:flex-none md:text-sm"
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
          // Start loading as the menu opens, so picking a race rarely waits.
          onOpenChange={(open) => {
            if (open && summary) onNeedHistory();
          }}
        >
          <SelectTrigger
            id="leaderboard-race"
            aria-label="Race"
            className="h-10 min-h-10 min-w-0 flex-1 rounded-lg border-input/80 bg-background/80 px-3 text-base md:w-[11.5rem] md:flex-none md:text-sm"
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

      {ratedLadder === "2v2" && roster !== "2v2" ? (
        <p className="text-xs text-muted-foreground">
          {roster} matches are rated on the {ladderLabel("2v2")} ladder, so this tab shows those ratings.
        </p>
      ) : null}

      {filters.race !== "all" ? (
        <p className="text-xs text-muted-foreground">
          {filters.race} standings use maps, then win rate, then K/D. Elo is not tracked per race.
        </p>
      ) : null}

      <div
        ref={listTopRef}
        className="flex min-h-[2.25rem] flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground"
      >
        <p className="flex flex-wrap items-baseline gap-x-2">
          <span aria-live="polite">{rangedLabel}</span>
          <span className="text-xs">{tableSpan}</span>
        </p>
        {/* Sorting only reorders, so on phones it sits with the list it changes. */}
        <div className="ml-auto flex items-center gap-2">
          {hasActiveFilters ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={resetFilters}
              className="gap-1 max-md:min-h-[2.75rem]"
            >
              <X aria-hidden="true" />
              Clear
            </Button>
          ) : null}
          <Select value={sort.key} onValueChange={selectSort}>
            <SelectTrigger
              aria-label="Sort by"
              className="h-10 min-h-10 w-[7.5rem] shrink-0 justify-start gap-1.5 rounded-lg border-input/80 bg-background/80 px-3 md:hidden [&>svg:last-child]:ml-auto"
            >
              <ArrowDownWideNarrow className="h-4 w-4 shrink-0 opacity-60" aria-hidden="true" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(filters.race === "all" ? CAREER_SORTS : RACE_SORTS).map((option) => (
                <SelectItem key={option.key} value={option.key}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {awaitingHistory ? (
        historyFailed ? (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border px-4 py-12 text-center text-sm text-muted-foreground">
            <p>Race standings could not be loaded.</p>
            <Button type="button" variant="outline" size="sm" onClick={onNeedHistory}>
              Try again
            </Button>
          </div>
        ) : (
          <div className="space-y-2" role="status" aria-label="Loading race standings">
            {[0, 1, 2, 3, 4, 5].map((row) => (
              <div key={row} className="h-14 animate-pulse rounded-lg bg-muted/40" />
            ))}
          </div>
        )
      ) : listedCount > 0 ? (
        <div
          ref={listRef}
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
                  place={places.get(row.player.id) ?? row.rank}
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
                  place={places.get(player.id) ?? player.rank}
                  showMatches={sort.key === "matches"}
                  isHighlighted={namesMatch(player.name, highlightedName)}
                  onSelect={selectPlayer}
                />
              ))}
          <LeaderboardTable
            players={visiblePlayers}
            places={places}
            raceRows={visibleRaceRows ?? undefined}
            race={deferredFilters.race === "all" ? undefined : deferredFilters.race}
            isCareer={isCareer}
            sort={sort}
            onSort={handleSort}
            onSelectPlayer={selectPlayer}
            highlightedName={highlightedName}
          />
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-border px-4 py-12 text-center text-sm text-muted-foreground">
          {!isCareer && listPlayers.length === 0
            ? "No ranked games in the last 30 days. Switch to Career to see everyone."
            : filters.race === "all"
              ? sort.key === "winRate"
                ? `No players with ${MIN_RANKED_GAMES} or more games match. Sort by Elo to see everyone.`
                : isCareer
                  ? "No players match those filters."
                  : "No players match those filters in the last 30 days."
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
        sizeStandings={
          roster && !isAllRoster(roster) && roster !== "2v2"
            ? { label: roster, ladder: ratedLadder, players: board.players }
            : undefined
        }
        historyStatus={!summary ? "ready" : historyFailed ? "error" : "loading"}
        onRetryHistory={onNeedHistory}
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
