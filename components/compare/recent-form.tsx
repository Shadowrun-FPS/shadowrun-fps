"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import Link from "next/link";

import { LocalDateTime } from "@/components/local-date-time";
import { COMPARE_BAR_CLASS, COMPARE_INK_CLASS } from "@/lib/compare/config";
import { compactDisplayName } from "@/lib/compare/names";
import { formatMatchAxisLabel, formatMatchSpan, matchDayKey } from "@/lib/match-date";
import { cn } from "@/lib/utils";
import type { CompareEvidence, CompareOutcome, CompareScope, PlayerSample } from "@/types/compare";

const RECENT_LIMIT = 12;
const WIDTH = 640;
const HEIGHT = 220;
const PAD_LEFT = 36;
const PAD_RIGHT = 16;
const PAD_TOP = 16;
const PAD_BOTTOM = 28;

const OUTCOME_LABEL: Record<CompareOutcome, string> = {
  win: "Win",
  loss: "Loss",
  unresolved: "Unresolved",
};

interface PlotPoint {
  ms: number;
  value: number | null;
  matchId: string;
  finishedAt: string;
  map: string;
  mode: string;
  outcome: CompareOutcome;
  scoreLabel: string;
  kills: number | null;
  rounds: number | null;
}

interface Series {
  playerId: string;
  name: string;
  points: PlotPoint[];
}

interface ActivePoint {
  seriesIndex: number;
  pointIndex: number;
}

function pointFrom(item: CompareEvidence, value: number | null): PlotPoint | null {
  const ms = Date.parse(item.finishedAt);
  if (!Number.isFinite(ms)) return null;
  return {
    ms,
    value,
    matchId: item.matchId,
    finishedAt: item.finishedAt,
    map: item.map,
    mode: item.mode,
    outcome: item.outcome,
    scoreLabel: item.scoreLabel,
    kills: item.kills,
    rounds: item.rounds,
  };
}

function seriesFor(players: PlayerSample[], names: ReadonlyMap<string, string>, scope: CompareScope): Series[] {
  if (scope === "shared") {
    const matches = (players[0]?.evidence ?? []).slice(0, RECENT_LIMIT).reverse();
    return players.map((sample) => ({
      playerId: sample.playerId,
      name: names.get(sample.playerId) ?? "Player",
      points: matches.flatMap((match) => {
        const seat = sample.evidence.find((item) => item.matchId === match.matchId);
        const source = seat ?? { ...match, kills: null, rounds: null, killsPerRound: null };
        const point = pointFrom(source, seat?.killsPerRound ?? null);
        return point ? [point] : [];
      }),
    }));
  }

  return players.map((sample) => ({
    playerId: sample.playerId,
    name: names.get(sample.playerId) ?? "Player",
    points: [...sample.evidence]
      .filter((item) => item.killsPerRound != null)
      .slice(0, RECENT_LIMIT)
      .reverse()
      .flatMap((item) => {
        const point = pointFrom(item, item.killsPerRound);
        return point ? [point] : [];
      }),
  }));
}

function axisMax(series: Series[]): number {
  const peak = Math.max(
    ...series.flatMap((item) =>
      item.points.map((point) => point.value).filter((value): value is number => value != null),
    ),
    0,
  );
  return Math.max(1, Math.ceil(peak * 2) / 2);
}

function xAt(index: number, count: number): number {
  const plotWidth = WIDTH - PAD_LEFT - PAD_RIGHT;
  if (count <= 1) return PAD_LEFT + plotWidth / 2;
  return PAD_LEFT + (index / (count - 1)) * plotWidth;
}

function yFor(value: number, max: number): number {
  const plotHeight = HEIGHT - PAD_TOP - PAD_BOTTOM;
  return PAD_TOP + (1 - value / max) * plotHeight;
}

function segments(points: PlotPoint[], yMax: number): string[] {
  const lines: string[] = [];
  let current: string[] = [];
  const flush = () => {
    if (current.length > 1) lines.push(current.join(" "));
    current = [];
  };
  points.forEach((point, index) => {
    if (point.value == null) {
      flush();
      return;
    }
    current.push(`${xAt(index, points.length).toFixed(1)},${yFor(point.value, yMax).toFixed(1)}`);
  });
  flush();
  return lines;
}

function tickLabel(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function rangeLabel(points: PlotPoint[]): string | null {
  const dated = points.filter((point) => point.value != null);
  const first = dated[0];
  const last = dated[dated.length - 1];
  if (!first || !last) return null;
  return formatMatchSpan(first.ms, last.ms);
}

function sharedAxisLabels(points: PlotPoint[]): Array<{ index: number; label: string }> {
  const usable = points.flatMap((point, index) => (point.value != null ? [{ index, ms: point.ms }] : []));
  const first = usable[0];
  const last = usable[usable.length - 1];
  if (!first || !last) return [];
  const sameDay = matchDayKey(first.ms) === matchDayKey(last.ms);
  const withYear = matchDayKey(first.ms).slice(0, 4) !== matchDayKey(last.ms).slice(0, 4);
  const labelFor = (ms: number) => formatMatchAxisLabel(ms, sameDay, withYear);
  if (first.index === last.index) return [{ index: first.index, label: labelFor(first.ms) }];
  const labels = [{ index: first.index, label: labelFor(first.ms) }];
  if (usable.length >= 5) {
    const middle = usable[Math.floor((usable.length - 1) / 2)];
    if (middle && middle.index !== first.index && middle.index !== last.index) {
      const middleLabel = labelFor(middle.ms);
      if (middleLabel !== labels[0]?.label && middleLabel !== labelFor(last.ms)) {
        labels.push({ index: middle.index, label: middleLabel });
      }
    }
  }
  labels.push({ index: last.index, label: labelFor(last.ms) });
  return labels;
}

function valuedKeys(series: Series[]): ActivePoint[] {
  return series.flatMap((item, seriesIndex) =>
    item.points.flatMap((point, pointIndex) => (point.value != null ? [{ seriesIndex, pointIndex }] : [])),
  );
}

function samePoint(left: ActivePoint | null, right: ActivePoint): boolean {
  return left?.seriesIndex === right.seriesIndex && left.pointIndex === right.pointIndex;
}

function pointSummary(seriesName: string, point: PlotPoint): string {
  if (point.value == null) return `${seriesName}: no per-round kills`;
  const kpr = `${point.value.toFixed(1)} kills per round`;
  const counts =
    point.kills != null && point.rounds != null ? `, ${point.kills} kills over ${point.rounds} rounds` : "";
  return `${seriesName}: ${kpr}${counts} on ${point.map}`;
}

export function RecentForm({
  players,
  names,
  scope,
}: {
  players: PlayerSample[];
  names: ReadonlyMap<string, string>;
  scope: CompareScope;
}) {
  const series = useMemo(() => seriesFor(players, names, scope), [names, players, scope]);
  const plotted = series.some((item) => item.points.some((point) => point.value != null));
  const keys = useMemo(() => valuedKeys(series), [series]);
  const [active, setActive] = useState<ActivePoint | null>(null);
  const [pinned, setPinned] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const tooltipId = useId();

  useEffect(() => {
    setActive(null);
    setPinned(false);
  }, [players, scope]);

  useEffect(() => {
    if (!pinned) return;
    const onPointerDown = (event: PointerEvent) => {
      if (rootRef.current?.contains(event.target as Node)) return;
      setPinned(false);
      setActive(null);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [pinned]);

  const activate = useCallback((next: ActivePoint) => {
    setActive(next);
  }, []);

  const hover = useCallback(
    (next: ActivePoint) => {
      if (!pinned) setActive(next);
    },
    [pinned],
  );

  const leave = useCallback(() => {
    if (!pinned) setActive(null);
  }, [pinned]);

  const togglePin = useCallback((next: ActivePoint) => {
    setActive((current) => {
      if (samePoint(current, next) && pinned) {
        setPinned(false);
        return null;
      }
      setPinned(true);
      return next;
    });
  }, [pinned]);

  const onChartKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      if (keys.length === 0) return;
      if (event.key === "Escape") {
        setPinned(false);
        setActive(null);
        return;
      }
      const currentIndex = active
        ? keys.findIndex((item) => samePoint(item, active))
        : -1;
      if (event.key === "ArrowRight" || event.key === "ArrowDown") {
        event.preventDefault();
        const next = keys[(currentIndex + 1) % keys.length];
        if (next) {
          setPinned(true);
          setActive(next);
        }
      }
      if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
        event.preventDefault();
        const next = keys[(currentIndex - 1 + keys.length) % keys.length];
        if (next) {
          setPinned(true);
          setActive(next);
        }
      }
    },
    [active, keys],
  );

  if (!plotted) return null;
  const max = axisMax(series);
  const step = max <= 3 ? 0.5 : 1;
  const ticks = Array.from({ length: Math.round(max / step) + 1 }, (_, index) => Math.round(index * step * 10) / 10);
  const plotHeight = HEIGHT - PAD_TOP - PAD_BOTTOM;
  const sharedLabels = scope === "shared" ? sharedAxisLabels(series[0]?.points ?? []) : [];
  const caption =
    scope === "shared"
      ? "Each point is a match everyone selected played, evenly spaced from the oldest to the newest. Tap or hover a point for that match’s kills per round."
      : "Each line is that player's own matches, evenly spaced. The left end is their oldest match in this sample, and the right end is their newest. Tap or hover a point for that match’s kills per round.";
  const activeSeries = active ? series[active.seriesIndex] : null;
  const activePoint = activeSeries?.points[active?.pointIndex ?? -1];
  const activeValue = activePoint?.value ?? null;
  const tooltip =
    activeSeries && activePoint && activeValue != null && active
      ? {
          x: xAt(active.pointIndex, activeSeries.points.length),
          y: yFor(activeValue, max),
          series: activeSeries,
          seriesIndex: active.seriesIndex,
          point: activePoint,
          value: activeValue,
        }
      : null;
  const flipX = tooltip ? tooltip.x / WIDTH > 0.62 : false;
  const flipY = tooltip ? tooltip.y / HEIGHT < 0.38 : false;
  const summary = series
    .map((item) => {
      const values = item.points.filter((point): point is PlotPoint & { value: number } => point.value != null);
      return values.length > 0
        ? `${item.name}: ${values.map((point) => `${formatMatchAxisLabel(point.ms, false, false)} ${point.value.toFixed(1)}`).join(", ")}`
        : `${item.name}: no per-round kills`;
    })
    .join(". ");

  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-lg font-semibold tracking-tight">Kills per round</h2>
        <p className="text-sm text-muted-foreground">{caption}</p>
      </div>
      <div ref={rootRef} className="rounded-xl border border-border/60 bg-card p-3">
        <ul className="flex flex-wrap gap-x-4 gap-y-2">
          {series.map((item, index) => {
            const range = rangeLabel(item.points);
            return (
              <li key={item.playerId} className="flex min-w-0 items-baseline gap-2 text-sm">
                <span className={cn("h-0.5 w-4 shrink-0 self-center rounded-full", COMPARE_BAR_CLASS[index])} aria-hidden="true" />
                <span className="truncate font-medium" title={item.name}>
                  {compactDisplayName(item.name, 18)}
                </span>
                {range ? <span className="truncate text-muted-foreground">{range}</span> : null}
              </li>
            );
          })}
        </ul>
        <div
          className="relative mt-2 outline-none"
          tabIndex={0}
          role="group"
          aria-label={summary}
          aria-describedby={tooltip ? tooltipId : undefined}
          onKeyDown={onChartKeyDown}
          onPointerLeave={leave}
        >
          <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="h-56 w-full overflow-visible" aria-hidden="true">
            {ticks.map((tick) => {
              const y = PAD_TOP + (1 - tick / max) * plotHeight;
              return (
                <g key={tick}>
                  <line x1={PAD_LEFT} x2={WIDTH - PAD_RIGHT} y1={y} y2={y} stroke="hsl(var(--border))" strokeWidth="1" />
                  <text x={PAD_LEFT - 8} y={y + 4} textAnchor="end" className="fill-muted-foreground text-[11px]">
                    {tickLabel(tick)}
                  </text>
                </g>
              );
            })}
            {scope === "shared"
              ? sharedLabels.map((tick, index) => {
                  const count = series[0]?.points.length ?? 1;
                  const anchor = index === 0 ? "start" : index === sharedLabels.length - 1 ? "end" : "middle";
                  return (
                    <text
                      key={`${tick.index}-${tick.label}`}
                      x={xAt(tick.index, count)}
                      y={HEIGHT - 8}
                      textAnchor={anchor}
                      className="fill-muted-foreground text-[11px] pointer-events-none"
                    >
                      {tick.label}
                    </text>
                  );
                })
              : (
                <>
                  <text x={PAD_LEFT} y={HEIGHT - 8} className="fill-muted-foreground text-[11px] pointer-events-none">
                    Oldest match
                  </text>
                  <text x={WIDTH - PAD_RIGHT} y={HEIGHT - 8} textAnchor="end" className="fill-muted-foreground text-[11px] pointer-events-none">
                    Newest match
                  </text>
                </>
              )}
            {series.map((item, index) => (
              <g key={item.playerId} className={COMPARE_INK_CLASS[index]}>
                {segments(item.points, max).map((points) => (
                  <polyline
                    key={points}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    points={points}
                    className="pointer-events-none"
                  />
                ))}
                {item.points.map((point, pointIndex) => {
                  if (point.value == null) return null;
                  const isActive = samePoint(active, { seriesIndex: index, pointIndex });
                  const cx = xAt(pointIndex, item.points.length);
                  const cy = yFor(point.value, max);
                  return (
                    <g key={`${item.playerId}-${pointIndex}`}>
                      {isActive ? (
                        <circle cx={cx} cy={cy} r="9" fill="currentColor" fillOpacity="0.18" className="pointer-events-none" />
                      ) : null}
                      <circle cx={cx.toFixed(1)} cy={cy.toFixed(1)} r={isActive ? 5.5 : 3.5} fill="currentColor" className="pointer-events-none" />
                      <circle
                        cx={cx}
                        cy={cy}
                        r="14"
                        fill="transparent"
                        className="cursor-pointer"
                        onPointerEnter={() => hover({ seriesIndex: index, pointIndex })}
                        onFocus={() => activate({ seriesIndex: index, pointIndex })}
                        onClick={(event) => {
                          event.stopPropagation();
                          togglePin({ seriesIndex: index, pointIndex });
                        }}
                      />
                    </g>
                  );
                })}
              </g>
            ))}
          </svg>
          {tooltip ? (
            <div
              id={tooltipId}
              role="status"
              className={cn(
                "absolute z-10 w-max max-w-[13.5rem] rounded-md border border-border bg-popover px-2.5 py-2 text-xs text-popover-foreground shadow-md",
                pinned ? "pointer-events-auto" : "pointer-events-none",
              )}
              style={{
                left: `${(tooltip.x / WIDTH) * 100}%`,
                top: `${(tooltip.y / HEIGHT) * 100}%`,
                transform: `translate(${flipX ? "-100%" : "0"}, ${flipY ? "10px" : "calc(-100% - 10px)"})`,
              }}
            >
              <p className="flex items-center gap-1.5 font-semibold">
                <span
                  className={cn(
                    "h-2 w-2 shrink-0 rounded-full",
                    COMPARE_BAR_CLASS[tooltip.seriesIndex] ?? COMPARE_BAR_CLASS[0],
                  )}
                  aria-hidden="true"
                />
                <span className="min-w-0 truncate" title={tooltip.series.name}>
                  {compactDisplayName(tooltip.series.name, 18)}
                </span>
              </p>
              <p className="tabular-nums">{tooltip.value.toFixed(1)} kills / round</p>
              {tooltip.point.kills != null && tooltip.point.rounds != null ? (
                <p className="tabular-nums text-muted-foreground">
                  {tooltip.point.kills} kills in {tooltip.point.rounds} rounds
                </p>
              ) : null}
              <p className="text-muted-foreground">
                {tooltip.point.mode} on {tooltip.point.map}
              </p>
              <p className="text-muted-foreground">
                {OUTCOME_LABEL[tooltip.point.outcome]} {tooltip.point.scoreLabel}
              </p>
              <p className="text-muted-foreground">
                <LocalDateTime iso={tooltip.point.finishedAt} />
              </p>
              {pinned ? (
                <Link
                  prefetch={false}
                  href={`/matches?match=${tooltip.point.matchId}`}
                  className="mt-1 inline-block font-medium text-primary underline-offset-4 hover:underline"
                >
                  View match
                </Link>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
