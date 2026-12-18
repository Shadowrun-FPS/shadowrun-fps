/** Holds roughly a scoreboard's height, so the page moves as little as possible. */
export function ScoreboardPlaceholder({ rosterLabel = "4v4" }: { rosterLabel?: string }) {
  const seats = (Number.parseInt(rosterLabel, 10) || 4) * 2;
  return (
    <div
      className="animate-pulse rounded-md bg-muted/30"
      // A scoreboard is a fixed header plus one row per player.
      style={{ height: `${9.5 + seats * 2.55}rem` }}
      role="status"
      aria-label="Loading scoreboard"
    />
  );
}
