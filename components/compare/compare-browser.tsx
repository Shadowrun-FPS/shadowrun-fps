"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { X } from "lucide-react";

import { MapBreakdown } from "@/components/compare/map-breakdown";
import { CompareRaceBreakdown } from "@/components/compare/race-breakdown";
import { MatchEvidence } from "@/components/compare/match-evidence";
import { ComparisonTable } from "@/components/compare/metric-list";
import { RecentForm } from "@/components/compare/recent-form";
import { RankedLadderScope } from "@/components/leaderboard/ladder-switch";
import { RosterSizeSwitch, useRosterSelection } from "@/components/matches/roster-size-switch";
import { PlayerNameSearch } from "@/components/leaderboard/player-name-search";
import { PlayerSheet } from "@/components/leaderboard/player-sheet";
import { Button } from "@/components/ui/button";
import { RefreshButton } from "@/components/ui/refresh-button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PlayerFanOut } from "@/components/compare/player-fan-out";
import { QuickPickPlayers } from "@/components/leaderboard/quick-pick-players";
import { CopyLinkButton } from "@/components/ui/copy-link-button";
import { LocalDateTime } from "@/components/local-date-time";
import { MAX_COMPARE_PLAYERS } from "@/lib/compare/config";
import { compactDisplayName } from "@/lib/compare/names";
import { buildMetricRows, statCoverageNote } from "@/lib/compare/present";
import {
  activeFilterCount,
  compareHref,
  emptyCompareQuery,
  parseCompareSearch,
  queriesEqual,
} from "@/lib/compare/query";
import { buildComparison, listMaps, listModes } from "@/lib/compare/sample";
import { raceBoardsForPlayers } from "@/lib/player-race";
import { ladderRoster } from "@/lib/ranked-ladder";
import { payloadForRoster, postedLeaderboardRosters } from "@/lib/roster-size";
import { cn } from "@/lib/utils";
import type { CompareQuery, CompareScope, CompareWindow } from "@/types/compare";
import type { LeaderboardPayload } from "@/types";

const WINDOWS: Array<{ id: CompareWindow; label: string }> = [
  { id: "all", label: "All recorded history" },
  { id: "30d", label: "Last 30 days" },
  { id: "7d", label: "Last 7 days" },
];

export function CompareBrowser({
  data,
  initialQuery,
  onRefresh,
  isRefreshing,
}: {
  data: LeaderboardPayload;
  initialQuery: CompareQuery;
  onRefresh: () => void;
  isRefreshing: boolean;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rosterLabels = useMemo(() => postedLeaderboardRosters(data), [data]);
  const { roster, setRoster, ladder } = useRosterSelection(rosterLabels);
  const [query, setQuery] = useState(initialQuery);
  const [searchValue, setSearchValue] = useState("");
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);

  const scoped = useMemo(
    () => (roster ? payloadForRoster(data, roster) : data),
    [data, roster],
  );
  const players = useMemo(() => ladderRoster(scoped, ladder), [ladder, scoped]);
  const matches = scoped.ladders[ladder].matches;
  const byId = useMemo(() => new Map(players.map((player) => [player.id, player])), [players]);
  const names = useMemo(() => new Map(players.map((player) => [player.id, player.name])), [players]);
  const modes = useMemo(() => listModes(matches), [matches]);
  const maps = useMemo(() => listMaps(matches), [matches]);
  const searchKey = searchParams.toString();

  useEffect(() => {
    const parsed = parseCompareSearch(
      {
        players: searchParams.get("players"),
        window: searchParams.get("window"),
        map: searchParams.get("map"),
        mode: searchParams.get("mode"),
        scope: searchParams.get("scope"),
      },
      { playerIds: new Set(players.map((player) => player.id)), maps: new Set(maps), modes },
    );
    setQuery((current) => (queriesEqual(current, parsed) ? current : parsed));
  }, [maps, modes, players, searchKey, searchParams]);

  useEffect(() => {
    const href = compareHref(query, ladder, roster);
    const current = `${window.location.pathname}${window.location.search}`;
    if (current !== href) router.replace(href, { scroll: false });
  }, [ladder, query, roster, router]);

  const model = useMemo(() => buildComparison(scoped, query, ladder), [ladder, query, scoped]);
  const rows = useMemo(() => buildMetricRows(model.players), [model.players]);
  const raceBoards = useMemo(
    () => raceBoardsForPlayers(model.matches, query.playerIds),
    [model.matches, query.playerIds],
  );
  const coverageNote = useMemo(() => statCoverageNote(model.players, names), [model.players, names]);
  const people = useMemo(
    () =>
      query.playerIds.map((id) => ({
        id,
        name: names.get(id) ?? "Player",
        matches: model.players.find((sample) => sample.playerId === id)?.matches ?? 0,
      })),
    [model.players, names, query.playerIds],
  );
  const filterCount = activeFilterCount(query);
  const atLimit = query.playerIds.length >= MAX_COMPARE_PLAYERS;

  const selectable = players.filter((player) => !query.playerIds.includes(player.id));

  const updateFilters = (partial: Partial<CompareQuery>) => {
    setQuery((current) => ({ ...current, ...partial }));
  };

  const addPlayer = (playerId: string) => {
    setQuery((current) => {
      if (current.playerIds.includes(playerId) || current.playerIds.length >= MAX_COMPARE_PLAYERS) {
        return current;
      }
      return { ...current, playerIds: [...current.playerIds, playerId] };
    });
    setSearchValue("");
  };

  const openPlayer = useCallback((playerId: string) => {
    setSelectedPlayerId(playerId);
  }, []);

  const selectedPlayer = useMemo(
    () => (selectedPlayerId ? (byId.get(selectedPlayerId) ?? null) : null),
    [byId, selectedPlayerId],
  );

  return (
    <RankedLadderScope ladder={ladder} roster={roster ?? undefined}>
    <div className="min-w-0 space-y-6">
      <div className="flex items-start justify-between gap-3">
        <RosterSizeSwitch labels={rosterLabels} value={roster} onChange={setRoster} />
        <div className="flex flex-col items-end gap-1">
          <div className="flex flex-wrap justify-end gap-2">
            <CopyLinkButton
              getUrl={() =>
                `${window.location.origin}${compareHref(query, ladder, roster)}`
              }
            />
            <RefreshButton onRefresh={onRefresh} isRefreshing={isRefreshing} label="Refresh" />
          </div>
          <p className="text-xs text-muted-foreground">
            Updated <LocalDateTime iso={data.updatedAt} />
          </p>
        </div>
      </div>

      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div className="min-w-0 flex-1">
            <PlayerNameSearch
              id="compare-player"
              value={searchValue}
              onChange={setSearchValue}
              players={selectable}
              onSelectPlayer={addPlayer}
              disabled={atLimit}
              placeholder={atLimit ? "Remove a player to add someone else" : "Add a player"}
              aria-label={atLimit ? "Remove a player to add someone else" : "Add a player to the comparison"}
            />
          </div>
          {query.playerIds.length > 0 ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="min-h-11"
              onClick={() => setQuery((current) => ({ ...current, playerIds: [] }))}
            >
              Clear
            </Button>
          ) : null}
        </div>
        {atLimit ? (
          <p className="text-sm text-muted-foreground">4 players is the limit. Remove one to add someone else.</p>
        ) : null}
        {query.playerIds.length === 0 ? (
          <div className="space-y-4 rounded-xl border border-dashed border-border px-4 py-6">
            <p className="text-center text-sm text-muted-foreground">
              Add two to four players to compare recorded performances.
            </p>
            {players.length >= 2 ? (
              <div className="flex justify-center">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    addPlayer(players[0].id);
                    addPlayer(players[1].id);
                  }}
                >
                  Compare the top two
                </Button>
              </div>
            ) : null}
            <QuickPickPlayers
              heading="Or start with one"
              players={players}
              onPick={addPlayer}
            />
          </div>
        ) : (
          <>
          <PlayerFanOut
            players={query.playerIds.flatMap((id) => byId.get(id) ?? [])}
            onOpen={openPlayer}
          />
          <ul className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-border/60 bg-border/60 md:grid-cols-2">
            {query.playerIds.map((id, index) => {
              const player = byId.get(id);
              const name = player?.name ?? "Player";
              const spansRow = query.playerIds.length % 2 === 1 && index === query.playerIds.length - 1;
              return (
                <li
                  key={id}
                  className={cn("flex min-w-0 items-center gap-1 bg-card pl-3", spansRow && "md:col-span-2")}
                >
                  <button
                    type="button"
                    onClick={() => openPlayer(id)}
                    className="min-w-0 flex-1 truncate py-3 text-left text-sm font-medium underline-offset-4 hover:underline"
                    title={name}
                  >
                    {compactDisplayName(name, 32)}
                  </button>
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-11 w-11 shrink-0 px-0 sm:w-auto sm:px-3"
                    aria-label={`Remove ${name}`}
                    onClick={() =>
                      setQuery((current) => ({
                        ...current,
                        playerIds: current.playerIds.filter((playerId) => playerId !== id),
                      }))
                    }
                  >
                    <X aria-hidden="true" />
                    <span className="sr-only sm:not-sr-only">Remove</span>
                  </Button>
                </li>
              );
            })}
          </ul>
          </>
        )}
        {query.playerIds.length === 1 ? (
          <p className="text-sm text-muted-foreground">Add another player to compare these records.</p>
        ) : null}
      </section>

      <section className="space-y-3">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          <FilterField
            id="compare-time"
            label="Time"
            value={query.window}
            onValueChange={(value) => updateFilters({ window: value as CompareWindow })}
            options={WINDOWS}
          />
          <FilterField
            id="compare-map"
            label="Map"
            value={query.map ?? "all"}
            onValueChange={(value) => updateFilters({ map: value === "all" ? null : value })}
            options={[{ id: "all", label: "All maps" }, ...maps.map((map) => ({ id: map, label: map }))]}
          />
          <FilterField
            id="compare-scope"
            label="Matches"
            value={query.scope}
            onValueChange={(value) => updateFilters({ scope: value as CompareScope })}
            options={[
              { id: "own", label: "Each player's matches" },
              { id: "shared", label: "Shared matches only" },
            ]}
            />
          {filterCount > 0 ? (
            <div className="flex items-end">
              <Button
                type="button"
                variant="ghost"
                className="h-10 px-3"
                onClick={() => setQuery((current) => ({ ...emptyCompareQuery(), playerIds: current.playerIds }))}
              >
                Reset filters
              </Button>
            </div>
          ) : null}
          {modes.length > 1 ? (
            <FilterField
              id="compare-mode"
              label="Mode"
              value={query.mode ?? "all"}
              onValueChange={(value) => updateFilters({ mode: value === "all" ? null : value })}
              options={[{ id: "all", label: "All modes" }, ...modes.map((mode) => ({ id: mode, label: mode }))]}
            />
          ) : null}
        </div>
        <p className="text-sm text-muted-foreground">
          {query.scope === "shared"
            ? "Shared matches only includes games where every selected player was seated, on either team."
            : "Each player’s matches uses that player’s own games. Sample sizes can differ."}{" "}
          Numbers come from this snapshot, which may not be a complete career.
        </p>
      </section>

      {model.emptyShared ? (
        <div className="space-y-3 rounded-xl border border-dashed border-border px-4 py-8 text-center">
          <p className="text-sm text-muted-foreground">
            No recorded match contains every selected player with these filters.
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            {query.window !== "all" ? (
              <Button type="button" size="sm" variant="outline" onClick={() => updateFilters({ window: "all" })}>
                Use all recorded history
              </Button>
            ) : null}
            {query.map ? (
              <Button type="button" size="sm" variant="outline" onClick={() => updateFilters({ map: null })}>
                Clear map filter
              </Button>
            ) : null}
            <Button type="button" size="sm" variant="outline" onClick={() => updateFilters({ scope: "own" })}>
              Use each player’s matches
            </Button>
          </div>
        </div>
      ) : query.playerIds.length > 0 ? (
        <>
          <ComparisonTable rows={rows} people={people} onSelectPlayer={openPlayer} />
          {coverageNote ? <p className="text-xs text-muted-foreground">{coverageNote}</p> : null}
          <CompareRaceBreakdown
            boards={raceBoards}
            playerIds={query.playerIds}
            names={names}
            onSelectPlayer={openPlayer}
          />
          <RecentForm players={model.players} names={names} scope={query.scope} />
          <MapBreakdown players={model.players} names={names} onSelectPlayer={openPlayer} />
          <MatchEvidence players={model.players} names={names} scope={query.scope} />
        </>
      ) : null}

      <PlayerSheet
        player={selectedPlayer}
        players={players}
        matches={matches}
        history={data}
        open={selectedPlayerId !== null}
        showRank={
          selectedPlayer ? !scoped.ladders[ladder].unlistedPlayers.some((player) => player.id === selectedPlayer.id) : true
        }
        showCompareLink={false}
        onOpenChange={(open) => {
          if (!open) setSelectedPlayerId(null);
        }}
      />
    </div>
    </RankedLadderScope>
  );
}

function FilterField({
  id,
  label,
  value,
  onValueChange,
  options,
}: {
  id: string;
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  options: Array<{ id: string; label: string }>;
}) {
  return (
    <div className="space-y-1">
      <Label htmlFor={id} className="text-xs text-muted-foreground">
        {label}
      </Label>
      <Select value={value} onValueChange={onValueChange}>
        <SelectTrigger id={id}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.id} value={option.id}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
