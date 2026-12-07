"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Link2, Pin } from "lucide-react";

import { RankedLadderScope } from "@/components/leaderboard/ladder-switch";
import { PlayerSheet } from "@/components/leaderboard/player-sheet";
import { RosterSizeSwitch, useRosterSelection } from "@/components/matches/roster-size-switch";
import { SeriesSummary } from "@/components/rivals/series-summary";
import { RaceMeetings } from "@/components/rivals/race-meetings";
import { useRivalsPreference } from "@/components/rivals/use-rivals-preference";
import { PlayerIdentity } from "@/components/leaderboard/rank-tier-mark";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { ladderRoster } from "@/lib/ranked-ladder";
import {
  ALL_ROSTER_LABEL,
  payloadForRoster,
  postedLeaderboardRosters,
} from "@/lib/roster-size";
import { rivalryHref, rivalsOverviewHref } from "@/lib/rivals/links";
import { playerName, rivalIndexFromPayload } from "@/lib/rivals/pairs";
import { raceBoardsForPlayers } from "@/lib/player-race";
import type { LeaderboardPayload } from "@/types";

export function RivalryDetail({
  data,
  pairKey,
  playerIds,
  initialPlayerId,
}: {
  data: LeaderboardPayload;
  pairKey: string;
  playerIds: [string, string];
  initialPlayerId: string | null;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const rosterLabels = useMemo(() => postedLeaderboardRosters(data), [data]);
  const { roster, setRoster, ladder } = useRosterSelection(rosterLabels, null, {
    defaultLabel: ALL_ROSTER_LABEL,
  });
  const scoped = useMemo(
    () => (roster ? payloadForRoster(data, roster) : data),
    [data, roster],
  );
  const index = useMemo(() => rivalIndexFromPayload(scoped, ladder), [ladder, scoped]);
  const players = useMemo(() => ladderRoster(scoped, ladder), [ladder, scoped]);
  const prefs = useRivalsPreference(players, initialPlayerId);
  const stored = prefs.preference.selectedPlayerId;
  const starting =
    initialPlayerId && playerIds.includes(initialPlayerId)
      ? initialPlayerId
      : stored && playerIds.includes(stored)
        ? stored
        : playerIds[0];
  const [perspective, setPerspective] = useState(starting);
  const [sheetPlayerId, setSheetPlayerId] = useState<string | null>(null);
  const viewerId = playerIds.includes(perspective) ? perspective : playerIds[0];
  const pinned = prefs.preference.pinnedPairKeys.includes(pairKey);
  const matches = scoped.ladders[ladder].matches;
  const unlistedIds = useMemo(
    () => new Set(scoped.ladders[ladder].unlistedPlayers.map((player) => player.id)),
    [ladder, scoped],
  );
  const playersById = useMemo(() => new Map(players.map((player) => [player.id, player])), [players]);
  const sheetPlayer = sheetPlayerId ? (playersById.get(sheetPlayerId) ?? null) : null;
  const raceBoards = useMemo(() => {
    const series = index.seriesByKey.get(pairKey);
    if (!series) return [];
    const meetingIds = new Set(series.encounters.map((encounter) => encounter.matchId.toLowerCase()));
    const played = matches.filter((match) => meetingIds.has(match.id.toLowerCase()));
    return raceBoardsForPlayers(played, playerIds);
  }, [index, matches, pairKey, playerIds]);
  const raceNames = useMemo(() => {
    const labels = new Map<string, string>();
    for (const playerId of playerIds) labels.set(playerId, playerName(index, playerId));
    return labels;
  }, [index, playerIds]);

  const choosePerspective = (playerId: string) => {
    setPerspective(playerId);
    router.replace(rivalryHref(pairKey, playerId, ladder, roster), { scroll: false });
  };

  const copyLink = async () => {
    const url = `${window.location.origin}${rivalryHref(pairKey, viewerId, ladder, roster)}`;
    try {
      await navigator.clipboard.writeText(url);
      toast({ title: "Link copied" });
    } catch {
      toast({ title: "Could not copy the link", variant: "destructive" });
    }
  };

  return (
    <RankedLadderScope ladder={ladder} roster={roster ?? undefined}>
    <div className="space-y-6">
      <RosterSizeSwitch labels={rosterLabels} value={roster} onChange={setRoster} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href={rivalsOverviewHref(viewerId, ladder, roster)}
          className="text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          All rivals
        </Link>
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="outline" onClick={() => void copyLink()}>
            <Link2 aria-hidden="true" />
            Copy link
          </Button>
          <Button
            type="button"
            size="sm"
            variant={pinned ? "secondary" : "outline"}
            aria-pressed={pinned}
            onClick={() => prefs.togglePin(pairKey)}
          >
            <Pin aria-hidden="true" />
            {pinned ? "Pinned" : "Pin"}
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {[playerIds[0], playerIds[1]].map((playerId) => {
          const player = index.players.get(playerId);
          return (
            <button
              key={playerId}
              type="button"
              onClick={() => setSheetPlayerId(playerId)}
              className="min-w-0 text-left underline-offset-4 hover:underline"
            >
              <PlayerIdentity
                name={player?.name ?? playerName(index, playerId)}
                tier={player?.tier}
                nameClassName="text-lg font-semibold"
              />
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Series perspective">
        {playerIds.map((playerId) => (
          <Button
            key={playerId}
            type="button"
            size="sm"
            variant={viewerId === playerId ? "secondary" : "outline"}
            aria-pressed={viewerId === playerId}
            onClick={() => choosePerspective(playerId)}
          >
            As {playerName(index, playerId)}
          </Button>
        ))}
      </div>

      <p className="text-sm text-muted-foreground">
        The same rivalry, read from {playerName(index, viewerId)}&apos;s side. Last 30 days and
        recorded history are labeled separately. The snapshot may not include every past match.
      </p>

      <SeriesSummary index={index} viewerId={viewerId} pairKey={pairKey} detailed />
      <RaceMeetings boards={raceBoards} playerIds={playerIds} names={raceNames} />

      <PlayerSheet
        player={sheetPlayer}
        players={players}
        matches={matches}
        history={data}
        open={sheetPlayerId !== null}
        showRank={sheetPlayer ? !unlistedIds.has(sheetPlayer.id) : true}
        showRivalsLink={false}
        onOpenChange={(open) => {
          if (!open) setSheetPlayerId(null);
        }}
      />
    </div>
    </RankedLadderScope>
  );
}
