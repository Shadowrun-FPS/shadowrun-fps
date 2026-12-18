import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";

import { SeriesGameTabs } from "@/components/matches/series-game-tabs";
import { PageLinkButton } from "@/components/ui/page-link-button";
import { jsonLd } from "@/lib/json-ld";
import { getLeaderboard } from "@/lib/leaderboard";
import { seriesMatchesFocus } from "@/lib/match-browse";
import { matchShareSummary } from "@/lib/match-share";
import { playerDirectory, playerStatsPath } from "@/lib/player-slug";
import { getRankedMatches } from "@/lib/ranked-matches";
import { safeLog } from "@/lib/security";

export const revalidate = 60;

const SITE_URL = "https://www.shadowrunfps.com";

// Each match is rendered the first time it is opened, then reused.
export function generateStaticParams() {
  return [];
}

async function loadSeries(id: string) {
  const data = await getRankedMatches();
  return data?.series.find((series) => seriesMatchesFocus(series, decodeURIComponent(id))) ?? null;
}

/** Scoreboard names link to stats pages when the roster is available. */
async function loadPlayerPaths(): Promise<Record<string, string>> {
  const paths: Record<string, string> = {};
  try {
    const data = await getLeaderboard();
    if (!data) return paths;
    const { byId } = playerDirectory(data);
    for (const board of [data.ladders.team, data.ladders["2v2"]]) {
      for (const player of [...board.players, ...board.unlistedPlayers]) {
        const slug = byId.get(player.id.toLowerCase());
        if (slug) paths[player.id] = playerStatsPath(slug);
      }
    }
  } catch (error) {
    safeLog.error("Failed to load players for a match page:", error);
  }
  return paths;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const series = await loadSeries((await params).id);
  if (!series) {
    return { title: "Match not found", robots: { index: false, follow: true } };
  }
  const summary = matchShareSummary(series);
  const title = `${summary.maps}: ${summary.score}`;
  const description = `Shadowrun FPS ranked ${summary.kind} on ${summary.maps}, ${summary.day}. ${summary.score}.`;
  const path = `/matches/${series.id}`;

  return {
    // The matches layout sets a plain title, so the site name is added here.
    title: { absolute: `${title} | Shadowrun FPS` },
    description,
    alternates: { canonical: path },
    // The card drawn by opengraph-image.tsx is picked up without being named here.
    openGraph: {
      title: `${title} | Shadowrun FPS`,
      description,
      url: `${SITE_URL}${path}`,
      siteName: "Shadowrun FPS",
      locale: "en_US",
      type: "website",
    },
    twitter: { card: "summary_large_image", title: `${title} | Shadowrun FPS`, description },
  };
}

export default async function MatchPage({ params }: { params: Promise<{ id: string }> }) {
  const series = await loadSeries((await params).id);
  if (!series) notFound();

  const summary = matchShareSummary(series);
  const path = `/matches/${series.id}`;
  const breadcrumbs = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
      { "@type": "ListItem", position: 2, name: "Matches", item: `${SITE_URL}/matches` },
      { "@type": "ListItem", position: 3, name: summary.maps, item: `${SITE_URL}${path}` },
    ],
  };

  return (
    <div className="mx-auto w-full min-w-0 max-w-5xl space-y-4 px-3 pb-10 pt-4 sm:px-6 sm:pt-8 lg:px-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbs) }} />
      <Link
        href="/matches"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="h-4 w-4" aria-hidden />
        All matches
      </Link>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{summary.score}</h1>
          <p className="text-sm text-muted-foreground">
            Ranked {summary.kind} on {summary.day}
          </p>
        </div>
        <PageLinkButton path={path} />
      </div>
      <SeriesGameTabs
        series={series}
        playerPaths={await loadPlayerPaths()}
        showMapBanner
        showEloChange
      />
    </div>
  );
}
