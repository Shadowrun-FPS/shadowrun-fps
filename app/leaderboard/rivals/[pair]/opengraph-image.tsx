import { notFound } from "next/navigation";

import { getLeaderboard } from "@/lib/leaderboard";
import { CARD_CONTENT_TYPE, CARD_SIZE, versusCard } from "@/lib/og-card";
import { ladderRoster } from "@/lib/ranked-ladder";
import { parsePairParam, rivalIndexFromPayload, seriesRecord } from "@/lib/rivals/pairs";

export const alt = "Two ranked Shadowrun FPS players and their series record";
export const size = CARD_SIZE;
export const contentType = CARD_CONTENT_TYPE;
export const revalidate = 3600;

export function generateStaticParams() {
  return [];
}

export default async function Image({ params }: { params: Promise<{ pair: string }> }) {
  const { pair } = await params;
  const parsed = parsePairParam(pair);
  const data = parsed ? await getLeaderboard() : null;
  if (!parsed || !data) notFound();

  // The card cannot see which ladder was linked, so it takes the first that has both.
  for (const ladder of ["team", "2v2"] as const) {
    const byId = new Map(ladderRoster(data, ladder).map((player) => [player.id, player]));
    const players = parsed.playerIds.flatMap((id) => byId.get(id) ?? []);
    if (players.length !== 2) continue;
    const series = rivalIndexFromPayload(data, ladder).seriesByKey.get(parsed.key);
    const record = series ? seriesRecord(series.encounters, players[0].id) : null;
    return versusCard(
      players,
      record ? `Head to head  ${record.wins}–${record.losses}` : "No ranked series yet",
    );
  }
  notFound();
}
