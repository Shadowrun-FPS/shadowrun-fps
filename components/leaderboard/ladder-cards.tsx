import { RankTierMark } from "@/components/leaderboard/tier-mark";
import { formatElo, RANK_TIER_LABELS } from "@/lib/leaderboard-stats";
import { ladderLabel } from "@/lib/ranked-ladder";
import { cn } from "@/lib/utils";
import type { LeaderboardPlayer, RankedLadderId } from "@/types";

export interface LadderCard {
  ladder: RankedLadderId;
  /** Null when the player has games on this ladder but no rating yet. */
  profile: LeaderboardPlayer | null;
}

const CARD_CLASS = "flex min-w-0 items-center gap-3 rounded-lg border px-3 py-2.5 text-left";

/**
 * A player's rank on each ladder they have played, shown side by side. With two
 * ladders the cards also pick which one's stats are shown.
 */
export function LadderCards({
  cards,
  ladder,
  onChange,
}: {
  cards: LadderCard[];
  ladder: RankedLadderId;
  onChange: (ladder: RankedLadderId) => void;
}) {
  if (cards.length === 0) return null;
  const selectable = cards.length > 1;

  // Always two columns, so a ladder that loads late does not resize the first.
  return (
    <div role="group" aria-label="Ranks" className="grid grid-cols-2 gap-2">
      {cards.map((card) => {
        const selected = selectable && card.ladder === ladder;
        const content = (
          <>
            {card.profile ? <RankTierMark tier={card.profile.tier} size={32} /> : null}
            <span className="min-w-0">
              <span className="block text-xs font-medium text-muted-foreground">
                {ladderLabel(card.ladder)}
              </span>
              <span className="block text-lg font-semibold leading-tight tabular-nums">
                {card.profile ? formatElo(card.profile.elo) : "—"}
              </span>
              <span className="block truncate text-xs text-muted-foreground">
                {card.profile ? RANK_TIER_LABELS[card.profile.tier] : "No rating"}
              </span>
            </span>
          </>
        );

        return selectable ? (
          <button
            key={card.ladder}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(card.ladder)}
            className={cn(
              CARD_CLASS,
              "transition-[background-color,border-color,transform] duration-200 active:scale-[0.98] motion-reduce:transition-none",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              selected
                ? "border-primary bg-primary/10 shadow-[inset_0_-2px_0_hsl(var(--primary))]"
                : "border-border/80 hover:border-foreground/30 hover:bg-foreground/5",
            )}
          >
            {content}
          </button>
        ) : (
          <div key={card.ladder} className={cn(CARD_CLASS, "border-border/80")}>
            {content}
          </div>
        );
      })}
    </div>
  );
}
