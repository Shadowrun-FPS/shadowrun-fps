import { sanitizeString } from "@/lib/security";
import { RANKED_RACES, type RaceMapCounts, type RankedRace } from "@/types";

const MAX_RACE_LENGTH = 24;

export function emptyRaceMaps(): RaceMapCounts {
  return { Dwarf: 0, Elf: 0, Human: 0, Troll: 0 };
}

function rememberRace(names: string[], value: string): void {
  const clean = sanitizeString(value, MAX_RACE_LENGTH);
  if (!clean) return;
  if (names.some((name) => name.toLowerCase() === clean.toLowerCase())) return;
  names.push(clean);
}

/** Distinct race names from `race` and `racesPlayed`. Empty input stays null. */
export function readKnownRaces(race: unknown, racesPlayed: unknown): string | null {
  const names: string[] = [];
  if (typeof race === "string") rememberRace(names, race);
  if (Array.isArray(racesPlayed)) {
    for (const item of racesPlayed) {
      if (typeof item === "string") {
        rememberRace(names, item);
        continue;
      }
      if (!item || typeof item !== "object" || Array.isArray(item)) continue;
      const record = item as Record<string, unknown>;
      if (typeof record.race === "string") rememberRace(names, record.race);
      else if (typeof record.name === "string") rememberRace(names, record.name);
    }
  }
  return names.length > 0 ? names.join(", ") : null;
}

export function parseRaceMaps(value: unknown): RaceMapCounts {
  const source =
    value && typeof value === "object" && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {};
  const counts = emptyRaceMaps();
  for (const race of RANKED_RACES) {
    const raw = source[race];
    counts[race] =
      typeof raw === "number" && Number.isFinite(raw) ? Math.max(0, Math.trunc(raw)) : 0;
  }
  return counts;
}

export function isRankedRace(value: string): value is RankedRace {
  return (RANKED_RACES as readonly string[]).includes(value);
}
