import Link from "next/link";
import { Flame, GitCompare } from "lucide-react";

import { Button } from "@/components/ui/button";
import { compareHref, emptyCompareQuery } from "@/lib/compare/query";
import { rivalsOverviewHref } from "@/lib/rivals/links";
import { cn } from "@/lib/utils";
import type { RankedLadderId } from "@/types";

// Only the icon moves, so Download stays the one button that lifts.
// The same blue tint as Load More, so the sheet has one accent.
const SHORTCUT_COLOR =
  "border-primary/40 bg-primary/20 text-primary hover:bg-primary/30 hover:text-primary";
const ICON_MOTION =
  "h-11 sm:h-9 [&_svg]:transition-transform [&_svg]:duration-200 motion-reduce:[&_svg]:transition-none";
const FLAME_MOTION =
  "motion-safe:[&:hover_svg]:-translate-y-0.5 motion-safe:[&:hover_svg]:-rotate-6";
// The compare icon's two halves are its odd and even shapes; they part a little.
const COMPARE_MOTION =
  "[&_svg>*]:transition-transform [&_svg>*]:duration-200 motion-safe:[&:hover_svg>*:nth-child(odd)]:translate-x-[1.5px] motion-safe:[&:hover_svg>*:nth-child(even)]:-translate-x-[1.5px]";

/** The Rivals and Compare shortcuts on a player sheet or player page. */
export function PlayerActionButtons({
  playerId,
  ladder,
  showRivals = true,
  showCompare = true,
}: {
  playerId: string;
  ladder: RankedLadderId;
  showRivals?: boolean;
  showCompare?: boolean;
}) {
  if (!showRivals && !showCompare) return null;

  return (
    <nav
      aria-label="More about this player"
      className={cn("grid gap-2", showRivals && showCompare ? "grid-cols-2" : "grid-cols-1")}
    >
      {showRivals ? (
        <Button asChild variant="outline" size="sm" className={cn(ICON_MOTION, FLAME_MOTION, SHORTCUT_COLOR)}>
          <Link href={rivalsOverviewHref(playerId, ladder)}>
            <Flame size={16} aria-hidden="true" />
            Rivals
          </Link>
        </Button>
      ) : null}
      {showCompare ? (
        <Button asChild variant="outline" size="sm" className={cn(ICON_MOTION, COMPARE_MOTION, SHORTCUT_COLOR)}>
          <Link href={compareHref({ ...emptyCompareQuery(), playerIds: [playerId] }, ladder)}>
            <GitCompare size={16} aria-hidden="true" />
            Compare
          </Link>
        </Button>
      ) : null}
    </nav>
  );
}
