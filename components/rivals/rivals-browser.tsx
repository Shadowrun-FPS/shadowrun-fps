"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

import { RankedLadderScope, useLadderId, useRosterLabel } from "@/components/leaderboard/ladder-switch";
import { PlayerSheet } from "@/components/leaderboard/player-sheet";
import { RosterSizeSwitch, useRosterSelection } from "@/components/matches/roster-size-switch";
import { OpponentList } from "@/components/rivals/opponent-list";
import { RivalCard, ViewerChip } from "@/components/rivals/rival-card";
import { RivalryProgress } from "@/components/rivals/rivalry-progress";
import { SeriesSummary } from "@/components/rivals/series-summary";
import { useRivalsPreference } from "@/components/rivals/use-rivals-preference";
import { PlayerNameSearch } from "@/components/leaderboard/player-name-search";
import { PlayerIdentity } from "@/components/leaderboard/rank-tier-mark";
import { QuickPickPlayers } from "@/components/leaderboard/quick-pick-players";
import { ChevronDown, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Collapse } from "@/components/ui/collapse";
import { RefreshButton } from "@/components/ui/refresh-button";
import { LocalDateTime } from "@/components/local-date-time";
import { MAX_VISIBLE_UPDATES, PLAYER_ID_PATTERN } from "@/lib/rivals/config";
import {
  ALL_ROSTER_LABEL,
  postedLeaderboardRosters,
  payloadForRoster,
  DEFAULT_ROSTER_LABEL,
} from "@/lib/roster-size";
import { rivalsOverviewHref, rivalryHref } from "@/lib/rivals/links";
import { opponentIdFor, playerName, rivalIndexFromPayload } from "@/lib/rivals/pairs";
import { opponentSummaries, selectFeatured } from "@/lib/rivals/rank";
import { advanceSeen, captureSeen, updatesSinceLastSeen } from "@/lib/rivals/updates";
import { cn } from "@/lib/utils";
import type { LeaderboardPayload, RivalUpdate } from "@/types";
import type { RivalIndex } from "@/types/rivals";

const FIRST_ENCOUNTER_MARK = ":first_encounter:";

/** Several "first recorded encounter" lines say nothing new each time, so they fold into one. */
function FirstEncounterGroup({
  items,
  index,
  viewerId,
}: {
  items: RivalUpdate[];
  index: RivalIndex;
  viewerId: string;
}) {
  const [open, setOpen] = useState(false);
  const ladder = useLadderId();
  const rosterLabel = useRosterLabel();
  const listId = useId();
  return (
    <li className="rounded-lg border border-border/60 text-sm">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        aria-controls={listId}
        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left"
      >
        <span>
          First recorded encounters with {items.length} opponents
        </span>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-300 motion-reduce:transition-none",
            open && "rotate-180",
          )}
          aria-hidden="true"
        />
      </button>
      <Collapse open={open} id={listId}>
        <ul className="space-y-1 border-t border-border/60 px-3 py-2">
          {items.map((item) => {
            const series = item.pairKey ? index.seriesByKey.get(item.pairKey) : undefined;
            const name = series ? playerName(index, opponentIdFor(series, viewerId)) : "Unknown";
            return (
              <li key={item.id}>
                {item.pairKey ? (
                  <Link
                    prefetch={false}
                    href={rivalryHref(item.pairKey, viewerId, ladder, rosterLabel)}
                    className="hover:underline"
                  >
                    {name}
                  </Link>
                ) : (
                  name
                )}
              </li>
            );
          })}
        </ul>
      </Collapse>
    </li>
  );
}

function UpdateList({
  firstVisit,
  items,
  viewerId,
  index,
}: {
  firstVisit: boolean;
  items: RivalUpdate[];
  viewerId: string;
  index: RivalIndex;
}) {
  const visible = items.slice(0, MAX_VISIBLE_UPDATES);
  const ladder = useLadderId();
  const rosterLabel = useRosterLabel();
  const firstEncounters = visible.filter((item) => item.id.includes(FIRST_ENCOUNTER_MARK));
  const grouped = firstEncounters.length >= 2;
  const firstGroupedId = grouped ? firstEncounters[0]?.id : null;
  return (
    <section className="space-y-2" aria-live="polite">
      <h2 className="text-lg font-semibold tracking-tight">
        {firstVisit ? "Recent highlights" : "Since your last visit"}
      </h2>
      {firstVisit ? (
        <p className="text-sm text-muted-foreground">
          Highlights from the recorded history. These are not marked as unseen.
        </p>
      ) : null}
      {visible.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nothing new in the recorded meetings.</p>
      ) : (
        <ul className="space-y-2">
          {visible.map((item) => {
            if (grouped && item.id.includes(FIRST_ENCOUNTER_MARK)) {
              return item.id === firstGroupedId ? (
                <FirstEncounterGroup
                  key="first-encounters"
                  items={firstEncounters}
                  index={index}
                  viewerId={viewerId}
                />
              ) : null;
            }
            return (
              <li key={item.id} className="rounded-lg border border-border/60 px-3 py-2 text-sm">
                {item.pairKey ? (
                  <Link prefetch={false} href={rivalryHref(item.pairKey, viewerId, ladder, rosterLabel)} className="hover:underline">
                    {item.text}
                  </Link>
                ) : (
                  item.text
                )}
              </li>
            );
          })}
        </ul>
      )}
      {items.length > visible.length ? (
        <p className="text-xs text-muted-foreground">
          Showing {visible.length} of {items.length}. The rest stays until you come back.
        </p>
      ) : null}
    </section>
  );
}

export function RivalsBrowser({
  data,
  initialPlayerId,
  onRefresh,
  isRefreshing,
}: {
  data: LeaderboardPayload;
  initialPlayerId: string | null;
  onRefresh: () => void;
  isRefreshing: boolean;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedPlayerId = useMemo(() => {
    const fromUrl = searchParams.get("player");
    if (fromUrl && PLAYER_ID_PATTERN.test(fromUrl)) return fromUrl.toLowerCase();
    return initialPlayerId;
  }, [initialPlayerId, searchParams]);
  const rosterLabels = useMemo(() => postedLeaderboardRosters(data), [data]);
  const { roster, setRoster, ladder } = useRosterSelection(rosterLabels, null, {
    defaultLabel: ALL_ROSTER_LABEL,
  });
  const scoped = useMemo(
    () => (roster ? payloadForRoster(data, roster) : data),
    [data, roster],
  );
  const index = useMemo(() => rivalIndexFromPayload(scoped, ladder), [ladder, scoped]);
  const players = useMemo(
    () => [...scoped.ladders[ladder].players, ...scoped.ladders[ladder].unlistedPlayers],
    [ladder, scoped],
  );
  const prefs = useRivalsPreference(players, requestedPlayerId);
  const rememberSeen = prefs.rememberSeen;
  const [query, setQuery] = useState("");
  const [sheetPlayerId, setSheetPlayerId] = useState<string | null>(null);
  const replacedUrl = useRef(false);
  const viewerId = prefs.preference.selectedPlayerId;
  const viewer = viewerId ? index.players.get(viewerId) : null;
  const matches = scoped.ladders[ladder].matches;
  const unlistedIds = useMemo(
    () => new Set(scoped.ladders[ladder].unlistedPlayers.map((player) => player.id)),
    [ladder, scoped],
  );
  const playersById = useMemo(() => {
    const byId = new Map(players.map((player) => [player.id, player]));
    return byId;
  }, [players]);
  const sheetPlayer = sheetPlayerId ? (playersById.get(sheetPlayerId) ?? null) : null;
  const hydrated = prefs.hydrated;
  const baseline = viewerId && hydrated ? prefs.baselineFor(viewerId) : undefined;

  const summaries = useMemo(
    () => (viewerId ? opponentSummaries(index, viewerId) : []),
    [index, viewerId],
  );
  const featured = useMemo(
    () => (viewerId ? selectFeatured(index, viewerId) : null),
    [index, viewerId],
  );
  const updates = useMemo(() => {
    if (!viewerId || baseline === undefined || !featured) return null;
    return updatesSinceLastSeen(index, viewerId, baseline, featured.main?.opponentId ?? null);
  }, [baseline, featured, index, viewerId]);

  useEffect(() => {
    if (!hydrated || !viewerId || replacedUrl.current) return;
    replacedUrl.current = true;
    if (viewerId === requestedPlayerId) return;
    router.replace(rivalsOverviewHref(viewerId, ladder, roster), { scroll: false });
  }, [hydrated, ladder, requestedPlayerId, roster, router, viewerId]);

  useEffect(() => {
    if (!viewerId || !hydrated || !featured || !updates || baseline === undefined) return;
    const current = captureSeen(index, viewerId, featured.main?.opponentId ?? null);
    const next = advanceSeen(
      baseline,
      current,
      updates.items.slice(0, MAX_VISIBLE_UPDATES),
    );
    rememberSeen(viewerId, next);
  }, [baseline, featured, hydrated, index, rememberSeen, updates, viewerId]);

  const selectPlayer = (playerId: string) => {
    prefs.setSelectedPlayerId(playerId);
    router.replace(rivalsOverviewHref(playerId, ladder, roster), { scroll: false });
  };

  // The address drops the player too, or a reload would bring them straight back.
  const clearPlayer = () => {
    prefs.setSelectedPlayerId(null);
    setQuery("");
    router.replace(rivalsOverviewHref(null, ladder, roster), { scroll: false });
  };

  const featuredPair = featured?.main?.pairKey ?? featured?.emerging?.pairKey ?? null;
  const pinned = summaries.filter((summary) =>
    prefs.preference.pinnedPairKeys.includes(summary.pairKey),
  );

  return (
    <RankedLadderScope ladder={ladder} roster={roster ?? undefined}>
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-3">
        <RosterSizeSwitch labels={rosterLabels} value={roster} onChange={setRoster} />
        <div className="flex flex-col items-end gap-1">
          <div className="flex gap-2">
            <Button asChild variant="outline" size="sm">
              <Link prefetch={false} href={roster && roster !== DEFAULT_ROSTER_LABEL ? `/leaderboard?roster=${encodeURIComponent(roster)}` : "/leaderboard"}>
                Leaderboard
              </Link>
            </Button>
            <RefreshButton onRefresh={onRefresh} isRefreshing={isRefreshing} label="Refresh" />
          </div>
          <p className="text-xs text-muted-foreground">
            Updated <LocalDateTime iso={data.updatedAt} />
          </p>
        </div>
      </div>

      <section className="space-y-3">
        <div className="flex items-center gap-2">
          {viewer && prefs.viewerImage ? <ViewerChip name={viewer.name} image={prefs.viewerImage} /> : null}
          <div className="min-w-0 flex-1">
            <PlayerNameSearch
              id="rivals-player"
              value={query}
              onChange={setQuery}
              players={players}
              onSelectPlayer={selectPlayer}
              placeholder="Choose a player"
              aria-label="Choose a player to view rivalries"
            />
          </div>
        </div>
        {viewer ? (
          <p className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted-foreground">Viewing</span>
            <button
              type="button"
              onClick={() => setSheetPlayerId(viewer.id)}
              className="min-w-0 underline-offset-4 hover:underline"
            >
              <PlayerIdentity name={viewer.name} tier={viewer.tier} />
            </button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={clearPlayer}
              aria-label="Clear the selected player"
              className="gap-1 max-md:min-h-[2.75rem]"
            >
              <X aria-hidden="true" />
              Clear
            </Button>
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">
            Choose a player to see who they keep running into. The choice is saved on this browser.
          </p>
        )}
        {prefs.discordMatched ? (
          <p className="text-sm text-muted-foreground">
            Matched your Discord server nickname or username to this player. This does not verify
            that the account owns the player.
          </p>
        ) : null}
        <p className="text-sm text-muted-foreground">
          Featured rivals use meetings from the last 30 days. Series records below also keep the
          full snapshot, which may not be a complete career. Records are opposing-team results, and
          teammates share the same result.
        </p>
      </section>

      {!viewerId && hydrated ? (
        <QuickPickPlayers
          heading="Start with a top player"
          players={scoped.ladders[ladder].players}
          onPick={selectPlayer}
        />
      ) : null}

      {!viewerId || !featured ? null : (
        <>
          {featured.main || featured.nemesis || featured.emerging ? (
          <div className="grid gap-3 lg:grid-cols-3">
            <RivalCard
              heading="Main Rival"
              featured={featured.main}
              emptyText="No opponent has 5 meetings in the last 30 days, so there is no Main Rival yet."
              index={index}
              viewerId={viewerId}
              pinned={featured.main ? prefs.preference.pinnedPairKeys.includes(featured.main.pairKey) : false}
              onTogglePin={prefs.togglePin}
            />
            <RivalCard
              heading="Nemesis"
              featured={featured.nemesis}
              emptyText="A nemesis needs at least 5 meetings in the last 30 days and a win rate of 30% or lower."
              note={featured.nemesisNote}
              index={index}
              viewerId={viewerId}
              pinned={featured.nemesis ? prefs.preference.pinnedPairKeys.includes(featured.nemesis.pairKey) : false}
              onTogglePin={prefs.togglePin}
            />
            <RivalCard
              heading="Emerging Rival"
              featured={featured.emerging}
              emptyText="No opponent has 3 or 4 meetings in the last 30 days."
              note={featured.emergingNote}
              index={index}
              viewerId={viewerId}
              pinned={featured.emerging ? prefs.preference.pinnedPairKeys.includes(featured.emerging.pairKey) : false}
              onTogglePin={prefs.togglePin}
            />
          </div>
          ) : (
            <RivalryProgress
              summaries={summaries}
              index={index}
              viewerId={viewerId}
              notes={[featured.nemesisNote, featured.emergingNote]}
            />
          )}

          {updates ? (
            <UpdateList
              firstVisit={updates.firstVisit}
              items={updates.items}
              viewerId={viewerId}
              index={index}
            />
          ) : null}

          {pinned.length > 0 ? (
            <section className="space-y-2">
              <h2 className="text-lg font-semibold tracking-tight">Pinned</h2>
              <ul className="space-y-2">
                {pinned.map((summary) => (
                  <li key={summary.pairKey}>
                    <Link
                      prefetch={false}
                      href={rivalryHref(summary.pairKey, viewerId, ladder, roster)}
                      className="flex items-center justify-between gap-3 rounded-lg border border-border/60 px-3 py-2 text-sm hover:bg-muted/40"
                    >
                      <span>{playerName(index, summary.opponentId)}</span>
                      <span className="tabular-nums">
                        {summary.lifetime.wins}–{summary.lifetime.losses}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {featuredPair ? (
            <section className="space-y-3 rounded-xl border border-border/60 bg-card p-4">
              <h2 className="text-lg font-semibold tracking-tight">Featured series</h2>
              <SeriesSummary index={index} viewerId={viewerId} pairKey={featuredPair} />
            </section>
          ) : null}

          <OpponentList
            index={index}
            viewerId={viewerId}
            opponents={summaries}
            featured={featured}
          />
        </>
      )}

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
