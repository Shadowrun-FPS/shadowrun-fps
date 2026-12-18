"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import { useLadderId, useRosterLabel } from "@/components/leaderboard/ladder-switch";
import { PlayerIdentity } from "@/components/leaderboard/rank-tier-mark";
import { EMERGING_MIN, ESTABLISHED_MIN, RECENT_WINDOW_DAYS } from "@/lib/rivals/config";
import { rivalryHref } from "@/lib/rivals/links";
import type { OpponentSummary, RivalIndex } from "@/types/rivals";

const MAX_ROWS = 3;

function target(meetings: number): { goal: number; title: string } {
  return meetings < EMERGING_MIN
    ? { goal: EMERGING_MIN, title: "Emerging Rival" }
    : { goal: ESTABLISHED_MIN, title: "Main Rival" };
}

function ProgressRow({
  summary,
  index,
  viewerId,
  mounted,
}: {
  summary: OpponentSummary;
  index: RivalIndex;
  viewerId: string;
  mounted: boolean;
}) {
  const ladder = useLadderId();
  const rosterLabel = useRosterLabel();
  const opponent = index.players.get(summary.opponentId);
  const meetings = summary.recent.meetings;
  const { goal, title } = target(meetings);
  const percent = Math.min(100, Math.round((meetings / goal) * 100));

  return (
    <li>
      <Link
        href={rivalryHref(summary.pairKey, viewerId, ladder, rosterLabel)}
        className="block rounded-lg border border-border/60 px-3 py-2.5 transition-colors hover:bg-muted/40"
      >
        <div className="flex items-center justify-between gap-3">
          <PlayerIdentity name={opponent?.name ?? "Unknown"} tier={opponent?.tier} />
          <span className="shrink-0 text-sm tabular-nums text-muted-foreground">
            {meetings} of {goal}
          </span>
        </div>
        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={goal}
          aria-valuenow={meetings}
          aria-label={`${meetings} of ${goal} meetings toward ${title}`}
          className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"
        >
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-700 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none"
            style={{ width: mounted ? `${percent}%` : "0%" }}
          />
        </div>
        <p className="mt-1.5 text-xs text-muted-foreground">
          {goal - meetings} more {goal - meetings === 1 ? "meeting" : "meetings"} in{" "}
          {RECENT_WINDOW_DAYS} days to become {title === "Main Rival" ? "a" : "an"} {title}
        </p>
      </Link>
    </li>
  );
}

/** Replaces three empty featured cards when nobody qualifies yet. */
export function RivalryProgress({
  summaries,
  index,
  viewerId,
  notes,
}: {
  summaries: OpponentSummary[];
  index: RivalIndex;
  viewerId: string;
  notes: Array<string | null>;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  const closest = summaries
    .filter((summary) => summary.recent.meetings > 0)
    .sort(
      (left, right) =>
        right.recent.meetings - left.recent.meetings ||
        right.recent.newestMs - left.recent.newestMs,
    )
    .slice(0, MAX_ROWS);
  const extra = notes.filter((note): note is string => Boolean(note));

  return (
    <section className="space-y-3 rounded-xl border border-border/60 bg-card p-4">
      <div>
        <h2 className="text-lg font-semibold tracking-tight">Rivalries building</h2>
        <p className="text-sm text-muted-foreground">
          {closest.length > 0
            ? `Nobody has ${EMERGING_MIN} meetings in the last ${RECENT_WINDOW_DAYS} days yet. These are the closest.`
            : `No meetings in the last ${RECENT_WINDOW_DAYS} days yet. Play a few ranked games against the same opponent to start a rivalry.`}
        </p>
      </div>
      {closest.length > 0 ? (
        <ul className="space-y-2">
          {closest.map((summary) => (
            <ProgressRow
              key={summary.pairKey}
              summary={summary}
              index={index}
              viewerId={viewerId}
              mounted={mounted}
            />
          ))}
        </ul>
      ) : null}
      {extra.map((note) => (
        <p key={note} className="text-sm text-muted-foreground">
          {note}
        </p>
      ))}
      <p className="text-xs text-muted-foreground">
        Emerging Rival: {EMERGING_MIN} meetings in {RECENT_WINDOW_DAYS} days. Main Rival:{" "}
        {ESTABLISHED_MIN}. Nemesis: {ESTABLISHED_MIN} meetings and a win rate of 30% or lower.
      </p>
    </section>
  );
}
