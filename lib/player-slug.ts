import { PLAYER_ID_PATTERN } from "@/lib/rivals/config";
import { uniquePlayerByNames } from "@/lib/rivals/identity";
import type { LeaderboardPayload, RankedLadderId } from "@/types";

const SLUG_SUFFIX_LENGTH = 6;

export interface SlugPlayer {
  id: string;
  name: string;
}

export interface PlayerDirectory {
  /** Lowercase player id to canonical slug. */
  byId: Map<string, string>;
  /** Canonical slug to lowercase player id. */
  bySlug: Map<string, string>;
}

/** URL segment for a display name. Empty when the name has no letters or digits. */
export function slugifyPlayerName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * One slug per player. A name used once keeps the readable slug.
 * Shared names, empty names, and names that look like a player id get a suffix
 * or the full id so two players never share a path.
 */
export function assignPlayerSlugs(players: readonly SlugPlayer[]): Map<string, string> {
  const groups = new Map<string, SlugPlayer[]>();
  for (const player of players) {
    const id = player.id.toLowerCase();
    const base = slugifyPlayerName(player.name);
    const key = base || id;
    const group = groups.get(key);
    if (group) group.push({ id, name: player.name });
    else groups.set(key, [{ id, name: player.name }]);
  }

  const assigned = new Map<string, string>();
  const used = new Set<string>();
  for (const [base, group] of groups) {
    const only = group[0];
    if (!only || group.length !== 1 || !base || PLAYER_ID_PATTERN.test(base)) continue;
    assigned.set(only.id, base);
    used.add(base);
  }

  for (const [base, group] of groups) {
    const needsSuffix = group.length > 1 || !base || PLAYER_ID_PATTERN.test(base);
    if (!needsSuffix) continue;
    for (const player of group) {
      const suffix = player.id.slice(-SLUG_SUFFIX_LENGTH);
      const readable = base && !PLAYER_ID_PATTERN.test(base) ? `${base}-${suffix}` : player.id;
      const slug = used.has(readable) ? player.id : readable;
      assigned.set(player.id, slug);
      used.add(slug);
    }
  }

  return assigned;
}

/** Team and duo profiles, one row per id. The team name is kept when both exist. */
export function playersForSlugs(payload: LeaderboardPayload): SlugPlayer[] {
  const byId = new Map<string, SlugPlayer>();
  for (const board of [payload.ladders.team, payload.ladders["2v2"]]) {
    for (const player of [...board.players, ...board.unlistedPlayers]) {
      const id = player.id.toLowerCase();
      if (!byId.has(id)) byId.set(id, { id, name: player.name });
    }
  }
  return [...byId.values()];
}

export function playerDirectory(payload: LeaderboardPayload): PlayerDirectory {
  return directoryFromPlayers(playersForSlugs(payload));
}

export function directoryFromPlayers(players: readonly SlugPlayer[]): PlayerDirectory {
  const byId = assignPlayerSlugs(players);
  const bySlug = new Map<string, string>();
  for (const [id, slug] of byId) bySlug.set(slug, id);
  return { byId, bySlug };
}

/** Resolve a slug or a raw 24-character id. Unknown values return null. */
export function resolvePlayerParam(directory: PlayerDirectory, param: string): string | null {
  const value = param.trim().toLowerCase();
  if (!value) return null;
  if (PLAYER_ID_PATTERN.test(value) && directory.byId.has(value)) return value;
  return directory.bySlug.get(value) ?? null;
}

export function lookupPlayer(
  payload: LeaderboardPayload,
  param: string,
): { playerId: string; slug: string } | null {
  const directory = playerDirectory(payload);
  const playerId = resolvePlayerParam(directory, param);
  if (!playerId) return null;
  const slug = directory.byId.get(playerId);
  if (!slug) return null;
  return { playerId, slug };
}

export function playerStatsPath(slug: string): string {
  return `/players/${slug}`;
}

/**
 * The ranked player a signed-in person is, by Discord name.
 * The name must match exactly one player who has at least one recorded match.
 * `ladder` is the first board the player appears on, so links can open the right one.
 */
export function rankedPlayerMatch(
  payload: LeaderboardPayload,
  names: ReadonlyArray<string | null | undefined>,
): { id: string; ladder: RankedLadderId } | null {
  const played: Array<SlugPlayer & { ladder: RankedLadderId }> = [];
  const seen = new Set<string>();
  const boards = [
    ["team", payload.ladders.team],
    ["2v2", payload.ladders["2v2"]],
  ] as const;
  for (const [ladder, board] of boards) {
    for (const player of [...board.players, ...board.unlistedPlayers]) {
      const id = player.id.toLowerCase();
      if (player.matches < 1 || seen.has(id)) continue;
      seen.add(id);
      played.push({ id, name: player.name, ladder });
    }
  }
  const match = uniquePlayerByNames(played, names);
  return match ? { id: match.id, ladder: match.ladder } : null;
}

/**
 * Profile path for a signed-in person.
 * The Discord name must match exactly one player who has at least one recorded match.
 */
export function rankedProfileHref(
  payload: LeaderboardPayload,
  names: ReadonlyArray<string | null | undefined>,
): string | null {
  const match = rankedPlayerMatch(payload, names);
  if (!match) return null;
  const slug = playerDirectory(payload).byId.get(match.id);
  return slug ? playerStatsPath(slug) : null;
}
