import type { MatchScoreboardPlayer } from "@/types";
import type { RankedMoneyColumns } from "@/types/ranked-scoreboard";

export type ScoreboardUnit = "$ Total" | "#" | "%" | "$";

export type ScoreboardViewId =
  | "stat_summary"
  | "combat"
  | "team_play"
  | "artifact"
  | "friendly_fire"
  | "round_end"
  | "accuracy";

export interface ScoreboardField {
  label: string;
  field: string;
  unit: ScoreboardUnit;
}

export interface ScoreboardView {
  id: ScoreboardViewId;
  title: string;
  fields: ScoreboardField[];
}

export interface ScoreboardColumn {
  label: string;
  unit: string;
  read: (player: MatchScoreboardPlayer) => number | null;
}

/** Retail column order. Cash detail uses the same slots in moneyColumns. */
export const SCOREBOARD_VIEWS: ScoreboardView[] = [
  {
    id: "stat_summary",
    title: "Stat Summary",
    fields: [
      { label: "Bonus", field: "bonus_total", unit: "$ Total" },
      { label: "Kills", field: "kills", unit: "#" },
      { label: "Deaths", field: "deaths", unit: "#" },
      { label: "Resurrects", field: "resurrects", unit: "#" },
      { label: "Friendly Fire", field: "friendly_fire_total", unit: "$" },
    ],
  },
  {
    id: "combat",
    title: "Combat",
    fields: [
      { label: "Combat", field: "combat_total", unit: "$ Total" },
      { label: "Kill", field: "kills", unit: "#" },
      { label: "Damage", field: "damage_percent", unit: "%" },
      { label: "Body Clear", field: "body_clear_percent", unit: "%" },
    ],
  },
  {
    id: "team_play",
    title: "Team Play",
    fields: [
      { label: "Team Play", field: "team_play_total", unit: "$ Total" },
      { label: "Healing", field: "healing_percent", unit: "%" },
      { label: "Resurrect", field: "resurrects", unit: "#" },
      { label: "Res. Extra", field: "res_extra_money", unit: "$" },
    ],
  },
  {
    id: "artifact",
    title: "Artifact",
    fields: [
      { label: "Artifact", field: "artifact_total", unit: "$ Total" },
      { label: "Pickup", field: "pickups", unit: "#" },
      { label: "Carry", field: "carry_percent", unit: "%" },
      { label: "Score", field: "scores", unit: "#" },
    ],
  },
  {
    id: "friendly_fire",
    title: "Friendly Fire",
    fields: [
      { label: "FF", field: "friendly_fire_total", unit: "$ Total" },
      { label: "Penalty", field: "penalties", unit: "#" },
      { label: "Damage", field: "damage_percent", unit: "%" },
    ],
  },
  {
    id: "round_end",
    title: "Round End",
    fields: [
      { label: "Round End", field: "round_end_total", unit: "$ Total" },
      { label: "Major Win", field: "major_wins", unit: "#" },
      { label: "Minor Win", field: "minor_wins", unit: "#" },
      { label: "Rounds", field: "rounds", unit: "#" },
      { label: "Upkeep", field: "upkeep_money", unit: "$" },
    ],
  },
  {
    id: "accuracy",
    title: "Accuracy",
    fields: [
      { label: "Hit %", field: "hit_percent", unit: "%" },
      { label: "Shots Fired", field: "shots_fired", unit: "#" },
      { label: "Shots Hit", field: "shots_hit", unit: "#" },
    ],
  },
];

const SLOT_COUNT = 5;

function finite(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export function scoreboardSupportsCash(id: ScoreboardViewId): id is keyof RankedMoneyColumns {
  return id !== "stat_summary" && id !== "accuracy";
}

export function playerHasScoreboard(player: MatchScoreboardPlayer): boolean {
  return player.scoreboard != null;
}

function statAt(player: MatchScoreboardPlayer, viewId: ScoreboardViewId, field: string): number | null {
  const section = player.scoreboard?.[viewId];
  if (!section || typeof section !== "object") return null;
  return finite((section as unknown as Record<string, unknown>)[field]);
}

function moneyAt(
  player: MatchScoreboardPlayer,
  viewId: keyof RankedMoneyColumns,
  index: number,
): number | null {
  const column = player.scoreboard?.moneyColumns?.[viewId];
  if (!column || index >= column.length) return null;
  return finite(column[index]);
}

export function scoreboardColumns(view: ScoreboardView, cash: boolean): Array<ScoreboardColumn | null> {
  const moneyView = cash && scoreboardSupportsCash(view.id) ? view.id : null;
  const columns: Array<ScoreboardColumn | null> = view.fields.map((field, index) => ({
    label: field.label,
    unit: moneyView && field.unit !== "$ Total" && field.field !== "rounds" ? "$" : field.unit,
    read: (player) =>
      moneyView ? moneyAt(player, moneyView, index) : statAt(player, view.id, field.field),
  }));
  while (columns.length < SLOT_COUNT) columns.push(null);
  return columns.slice(0, SLOT_COUNT);
}

export function formatScoreboardValue(value: number | null, unit: string): string {
  if (value == null) return "—";
  if (unit.startsWith("$")) {
    const amount = Math.abs(Math.trunc(value)).toLocaleString("en-US");
    return value < 0 ? `−$${amount}` : `$${amount}`;
  }
  if (unit === "%") {
    const rounded = Math.round(value * 10) / 10;
    return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)}%`;
  }
  return Math.trunc(value).toLocaleString("en-US");
}

export function bonusTotal(player: MatchScoreboardPlayer): number {
  return player.scoreboard?.stat_summary?.bonus_total ?? Number.NEGATIVE_INFINITY;
}
