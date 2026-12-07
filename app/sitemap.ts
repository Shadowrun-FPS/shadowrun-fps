import { MetadataRoute } from "next";

import { getLeaderboard } from "@/lib/leaderboard";
import { playerDirectory } from "@/lib/player-slug";
import { safeLog } from "@/lib/security";

const BASE_URL = "https://www.shadowrunfps.com";

/** Last content revision. A fresh `new Date()` would mark every URL as changed on each request. */
const LAST_UPDATED = new Date("2026-11-25");

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages: MetadataRoute.Sitemap = [
    {
      url: `${BASE_URL}/`,
      lastModified: LAST_UPDATED,
      changeFrequency: "monthly",
      priority: 1.0,
    },
    {
      url: `${BASE_URL}/download`,
      lastModified: LAST_UPDATED,
      changeFrequency: "yearly",
      priority: 0.9,
    },
    {
      url: `${BASE_URL}/troubleshoot`,
      lastModified: LAST_UPDATED,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${BASE_URL}/events`,
      lastModified: LAST_UPDATED,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${BASE_URL}/leaderboard`,
      lastModified: LAST_UPDATED,
      changeFrequency: "hourly",
      priority: 0.8,
    },
    {
      url: `${BASE_URL}/leaderboard/rivals`,
      lastModified: LAST_UPDATED,
      changeFrequency: "hourly",
      priority: 0.7,
    },
    {
      url: `${BASE_URL}/leaderboard/compare`,
      lastModified: LAST_UPDATED,
      changeFrequency: "hourly",
      priority: 0.7,
    },
    {
      url: `${BASE_URL}/matches`,
      lastModified: LAST_UPDATED,
      changeFrequency: "hourly",
      priority: 0.8,
    },
    {
      url: `${BASE_URL}/privacy`,
      lastModified: LAST_UPDATED,
      changeFrequency: "yearly",
      priority: 0.5,
    },
    {
      url: `${BASE_URL}/terms`,
      lastModified: LAST_UPDATED,
      changeFrequency: "yearly",
      priority: 0.5,
    },
  ];

  const data = await getLeaderboard();
  if (!data) return pages;

  const updated = new Date(data.updatedAt);
  const lastModified = Number.isNaN(updated.getTime()) ? LAST_UPDATED : updated;
  const directory = playerDirectory(data);
  const publicIds = new Set<string>();
  for (const board of [data.ladders.team, data.ladders["2v2"]]) {
    for (const player of board.players) publicIds.add(player.id.toLowerCase());
  }

  for (const playerId of publicIds) {
    const slug = directory.byId.get(playerId);
    if (!slug) {
      safeLog.error("Public player is missing a stats slug:", playerId);
      continue;
    }
    pages.push({
      url: `${BASE_URL}/players/${slug}`,
      lastModified,
      changeFrequency: "hourly",
      priority: 0.6,
    });
  }

  return pages;
}
