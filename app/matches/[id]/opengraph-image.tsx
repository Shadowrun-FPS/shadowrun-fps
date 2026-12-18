import path from "node:path";
import { notFound } from "next/navigation";

import { seriesMatchesFocus } from "@/lib/match-browse";
import { matchShareSummary } from "@/lib/match-share";
import { CARD_CONTENT_TYPE, CARD_SIZE, matchCard } from "@/lib/og-card";
import { getRankedMatches } from "@/lib/ranked-matches";

export const alt = "A ranked Shadowrun FPS match: map and final score";
export const size = CARD_SIZE;
export const contentType = CARD_CONTENT_TYPE;
export const revalidate = 3600;

export function generateStaticParams() {
  return [];
}

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const id = decodeURIComponent((await params).id);
  const data = await getRankedMatches();
  const series = data?.series.find((entry) => seriesMatchesFocus(entry, id));
  if (!series) notFound();

  const summary = matchShareSummary(series);
  const art = series.games[0]?.mapImage;
  return matchCard({
    mapImage: art ? `${path.basename(art, path.extname(art))}.jpg` : null,
    title: summary.maps,
    detail: `Ranked ${summary.kind}, ${summary.day}`,
    lineage: summary.lineage,
    rna: summary.rna,
  });
}
