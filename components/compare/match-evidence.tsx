"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import { LocalWhen, LocalWhenHint } from "@/components/local-date-time";
import { compactDisplayName } from "@/lib/compare/names";
import { cn } from "@/lib/utils";
import type { CompareEvidence, CompareScope, PlayerSample } from "@/types/compare";

const OUTCOME_LABEL = {
  win: "Win",
  loss: "Loss",
  unresolved: "Unresolved",
} as const;

function resultText(item: CompareEvidence): string {
  return `${OUTCOME_LABEL[item.outcome]} ${item.scoreLabel}${item.statsRecorded ? "" : " (no stats)"}`;
}

export function MatchEvidence({
  players,
  names,
  scope,
}: {
  players: PlayerSample[];
  names: ReadonlyMap<string, string>;
  scope: CompareScope;
}) {
  const [activeId, setActiveId] = useState(players[0]?.playerId ?? "");
  useEffect(() => {
    if (!players.some((sample) => sample.playerId === activeId)) {
      setActiveId(players[0]?.playerId ?? "");
    }
  }, [activeId, players]);
  const any = players.some((sample) => sample.evidence.length > 0);
  if (!any) return null;
  const active = players.find((sample) => sample.playerId === activeId) ?? players[0];

  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-lg font-semibold tracking-tight">Matches</h2>
        <p className="text-sm text-muted-foreground">
          {scope === "shared" ? "Games where every selected player was seated." : "Each player's matches in this sample."}
        </p>
      </div>
      {scope === "shared" ? (
        <SharedTable players={players} names={names} />
      ) : (
        <>
          {players.length > 1 ? (
            <div className="flex flex-wrap gap-2" role="tablist" aria-label="Player match lists">
              {players.map((sample) => {
                const name = names.get(sample.playerId) ?? "Player";
                const selected = sample.playerId === active?.playerId;
                return (
                  <button
                    key={sample.playerId}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    className={cn(
                      "inline-flex min-h-11 max-w-[11rem] items-center truncate rounded-full border px-3 text-sm",
                      selected ? "border-transparent bg-secondary" : "border-border/70 bg-card",
                    )}
                    title={name}
                    onClick={() => setActiveId(sample.playerId)}
                  >
                    {compactDisplayName(name, 18)}
                  </button>
                );
              })}
            </div>
          ) : null}
          {active ? <GameLog sample={active} /> : null}
        </>
      )}
    </section>
  );
}

function SharedTable({
  players,
  names,
}: {
  players: PlayerSample[];
  names: ReadonlyMap<string, string>;
}) {
  const matches = players[0]?.evidence ?? [];
  return (
    <div className="overflow-x-auto rounded-xl border border-border/60 bg-card">
      <table className="w-full min-w-[40rem] border-collapse text-sm">
        <thead>
          <tr className="text-left">
            <th className="sticky left-0 z-10 min-w-[12rem] bg-card px-3 py-3 font-medium text-muted-foreground shadow-[1px_0_0_0_hsl(var(--border))]">
              Match
              <LocalWhenHint className="mt-0.5 block text-[0.65rem] font-normal normal-case tracking-normal text-muted-foreground" />
            </th>
            {players.map((sample) => (
              <th key={sample.playerId} className="min-w-[8rem] px-3 py-3 font-semibold">
                <span className="block truncate" title={names.get(sample.playerId)}>
                  {compactDisplayName(names.get(sample.playerId) ?? "Player", 16)}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {matches.map((item) => (
            <tr key={item.matchId} className="border-t border-border/40">
              <th
                scope="row"
                className="sticky left-0 z-10 bg-card px-3 py-2.5 text-left font-medium shadow-[1px_0_0_0_hsl(var(--border))]"
              >
                <Link prefetch={false} href={`/matches?match=${item.matchId}`} className="underline-offset-4 hover:underline">
                  <LocalWhen iso={item.finishedAt} />
                  <span className="mt-0.5 block font-normal text-muted-foreground">{item.map}</span>
                </Link>
              </th>
              {players.map((sample) => {
                const seat = sample.evidence.find((entry) => entry.matchId === item.matchId);
                return (
                  <td key={sample.playerId} className="px-3 py-2.5 tabular-nums">
                    {seat ? resultText(seat) : "—"}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function GameLog({ sample }: { sample: PlayerSample }) {
  return (
    <div className="rounded-xl border border-border/60 bg-card">
      <table className="w-full table-fixed border-collapse text-sm">
        <thead>
          <tr className="text-left text-muted-foreground">
            <th className="w-[38%] px-3 py-3 font-medium">
              When
              <LocalWhenHint className="mt-0.5 block text-[0.65rem] font-normal normal-case tracking-normal text-muted-foreground" />
            </th>
            <th className="w-[32%] px-3 py-3 font-medium">Map</th>
            <th className="w-[30%] px-3 py-3 font-medium">Result</th>
          </tr>
        </thead>
        <tbody>
          {sample.evidence.map((item) => (
            <tr key={item.matchId} className="border-t border-border/40">
              <td className="px-2 py-2.5 md:px-3">
                <Link
                  prefetch={false}
                  href={`/matches?match=${item.matchId}`}
                  className="text-xs font-medium underline-offset-4 hover:underline md:text-sm"
                >
                  <LocalWhen iso={item.finishedAt} />
                </Link>
              </td>
              <td className="px-3 py-2.5 break-words">{item.map}</td>
              <td className="break-words px-3 py-2.5 tabular-nums">{resultText(item)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
