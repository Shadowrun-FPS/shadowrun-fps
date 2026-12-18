import { notFound } from "next/navigation";

import { getLeaderboard } from "@/lib/leaderboard";
import { payloadForPlayer } from "@/lib/leaderboard-slices";
import { CARD_CONTENT_TYPE, CARD_SIZE, playerCard } from "@/lib/og-card";
import { mainRaceFor } from "@/lib/player-race";
import { findLadderProfile } from "@/lib/player-sheet";
import { lookupPlayer } from "@/lib/player-slug";
import { ladderLabel } from "@/lib/ranked-ladder";

export const alt = "A player's ranked stats on Shadowrun FPS";
export const size = CARD_SIZE;
export const contentType = CARD_CONTENT_TYPE;
export const revalidate = 3600;

// Cards are drawn the first time a link is shared, then reused.
export function generateStaticParams() {
  return [];
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const data = await getLeaderboard();
  const found = data ? lookupPlayer(data, decodeURIComponent(slug).trim().toLowerCase()) : null;
  if (!data || !found) notFound();

  const slice = payloadForPlayer(data, found.playerId);
  for (const ladder of ["team", "2v2"] as const) {
    const player = findLadderProfile(data.ladders[ladder], found.playerId);
    if (!player) continue;
    const newestFirst = [...slice.ladders[ladder].matches].sort((left, right) =>
      right.finishedAt.localeCompare(left.finishedAt),
    );
    return playerCard(player, ladderLabel(ladder), mainRaceFor(player, newestFirst));
  }
  notFound();
}
