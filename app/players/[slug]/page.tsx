import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { PlayerStats } from "@/components/players/player-stats";
import { getLeaderboard } from "@/lib/leaderboard";
import { payloadForPlayer } from "@/lib/leaderboard-slices";
import { ogImages } from "@/lib/og-images";
import { findLadderProfile } from "@/lib/player-sheet";
import { lookupPlayer, playerDirectory, playerStatsPath } from "@/lib/player-slug";
import { safeLog } from "@/lib/security";
import { formatElo } from "@/lib/leaderboard-stats";
import type { LeaderboardPayload, LeaderboardPlayer, RankedLadderId } from "@/types";
import { jsonLd } from "@/lib/json-ld";
import { ladderLabel } from "@/lib/ranked-ladder";

export const revalidate = 60;

const SITE_URL = "https://www.shadowrunfps.com";

function readSlug(raw: string): string {
  try {
    return decodeURIComponent(raw).trim().toLowerCase();
  } catch (error) {
    safeLog.error("Failed to read player slug:", error);
    return raw.trim().toLowerCase();
  }
}

async function loadLeaderboard(): Promise<LeaderboardPayload | null> {
  try {
    return await getLeaderboard();
  } catch (error) {
    safeLog.error("Failed to load leaderboard for /players:", error);
    return null;
  }
}

function namedPlayer(data: LeaderboardPayload, playerId: string) {
  const team = findLadderProfile(data.ladders.team, playerId);
  if (team) return { player: team, ladder: "team" as const };
  const duo = findLadderProfile(data.ladders["2v2"], playerId);
  return duo ? { player: duo, ladder: "2v2" as const } : null;
}

function playerDescription(player: LeaderboardPlayer, ladder: RankedLadderId): string {
  return `${player.name}, ${ladderLabel(ladder)} rank ${player.rank}, Elo ${formatElo(player.elo)}, record ${player.wins}–${player.losses}. Ranked career and race stats.`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const data = await loadLeaderboard();
  const found = data ? lookupPlayer(data, readSlug(slug)) : null;
  const named = data && found ? namedPlayer(data, found.playerId) : null;

  if (!found || !named) {
    return {
      title: { absolute: "Player | Shadowrun FPS" },
      description: "Ranked career, rivals, and race stats.",
      robots: { index: false, follow: false },
      alternates: { canonical: "/leaderboard" },
    };
  }

  const { player } = named;
  const description = playerDescription(player, named.ladder);
  const canonical = `/players/${found.slug}`;
  const brandedTitle = `${player.name} | Shadowrun FPS`;
  const images = ogImages("leaderboard").map((image) => ({
    ...image,
    alt: `${player.name} ranked stats on Shadowrun FPS`,
  }));

  return {
    title: { absolute: brandedTitle },
    description,
    alternates: { canonical },
    authors: [{ name: "Shadowrun FPS Community", url: SITE_URL }],
    creator: "Shadowrun FPS Community",
    publisher: "Shadowrun FPS Community",
    openGraph: {
      title: brandedTitle,
      description,
      url: `${SITE_URL}${canonical}`,
      siteName: "Shadowrun FPS",
      locale: "en_US",
      type: "profile",
      username: player.name,
      images,
    },
    twitter: {
      card: "summary_large_image",
      title: brandedTitle,
      description,
      images,
      creator: "@ShadowrunFPS",
    },
  };
}

export default async function PlayerPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const requested = readSlug(slug);
  const data = await loadLeaderboard();

  if (!data) {
    return (
      <div className="mx-auto w-full min-w-0 max-w-5xl px-3 pb-10 pt-4 sm:px-6 sm:pt-8 lg:px-8">
        <p className="text-sm text-muted-foreground">Ranked stats are unavailable right now.</p>
      </div>
    );
  }

  const found = lookupPlayer(data, requested);
  if (!found) notFound();
  if (requested !== found.slug) redirect(`/players/${found.slug}`);

  const named = namedPlayer(data, found.playerId);
  const pageUrl = `${SITE_URL}/players/${found.slug}`;
  const structuredData = named
    ? [
        {
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
            { "@type": "ListItem", position: 2, name: "Ranked Leaderboard", item: `${SITE_URL}/leaderboard` },
            { "@type": "ListItem", position: 3, name: named.player.name, item: pageUrl },
          ],
        },
        {
          "@context": "https://schema.org",
          "@type": "ProfilePage",
          name: named.player.name,
          description: playerDescription(named.player, named.ladder),
          url: pageUrl,
          isPartOf: { "@type": "WebSite", name: "Shadowrun FPS", url: SITE_URL },
          mainEntity: {
            "@type": "Person",
            name: named.player.name,
            url: pageUrl,
          },
        },
      ]
    : [];

  const slice = payloadForPlayer(data, found.playerId);
  const { byId } = playerDirectory(data);
  const playerPaths: Record<string, string> = {};
  for (const board of [slice.ladders.team, slice.ladders["2v2"]]) {
    for (const entry of [...board.players, ...board.unlistedPlayers]) {
      const slug = byId.get(entry.id.toLowerCase());
      if (slug) playerPaths[entry.id] = playerStatsPath(slug);
    }
  }

  return (
    <div className="mx-auto w-full min-w-0 max-w-5xl px-3 pb-10 pt-4 sm:px-6 sm:pt-8 lg:px-8">
      {structuredData.map((schema) => (
        <script
          key={schema["@type"]}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLd(schema) }}
        />
      ))}
      <PlayerStats
        data={slice}
        playerId={found.playerId}
        ladderSizes={{
          team: data.ladders.team.players.length,
          "2v2": data.ladders["2v2"].players.length,
        }}
        playerPaths={playerPaths}
      />
    </div>
  );
}
