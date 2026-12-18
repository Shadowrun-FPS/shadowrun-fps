import { cn } from "@/lib/utils";

/** Pulsing placeholder bar. Sizes are set by the caller so shapes match real content. */
function Bar({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn("animate-pulse rounded bg-muted/50 motion-reduce:animate-none", className)}
    />
  );
}

/** Mirrors LeaderboardRow: rank, tier mark + name/record, Elo + secondary line. */
function StandingRowSkeleton() {
  return (
    <div className="flex min-h-11 items-center gap-3 rounded-xl border border-border/60 bg-card px-3 py-2.5">
      <Bar className="h-4 w-8 shrink-0" />
      <Bar className="h-6 w-6 shrink-0 rounded-full" />
      <div className="min-w-0 flex-1 space-y-1.5">
        <Bar className="h-4 w-32 max-w-full" />
        <Bar className="h-3 w-16" />
      </div>
      <div className="space-y-1.5">
        <Bar className="ml-auto h-4 w-16" />
        <Bar className="ml-auto h-3 w-24" />
      </div>
    </div>
  );
}

/** Mirrors the leaderboard: roster switch, highlights strip, filters, standings rows. */
export function LeaderboardSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading leaderboard">
      <div className="flex items-start justify-between gap-3">
        <Bar className="h-10 w-72 max-w-[60%] rounded-xl" />
        <Bar className="h-9 w-36 rounded-xl" />
      </div>
      <div className="space-y-2">
        <Bar className="h-4 w-20" />
        <div className="flex gap-2 overflow-hidden md:grid md:grid-cols-3">
          {[1, 2, 3].map((placeholder) => (
            <div
              key={placeholder}
              className="min-h-[5.75rem] w-[78%] shrink-0 space-y-2 rounded-xl border border-border/60 px-4 py-3 md:w-auto"
            >
              <Bar className="h-3 w-24" />
              <Bar className="h-6 w-40 max-w-full" />
              <Bar className="ml-auto h-4 w-14" />
            </div>
          ))}
        </div>
      </div>
      <div className="flex gap-2">
        <Bar className="h-10 flex-1 rounded-lg" />
        <Bar className="h-10 w-[8.5rem] rounded-lg sm:w-[11.5rem]" />
      </div>
      <div className="space-y-2">
        {Array.from({ length: 8 }, (_, index) => (
          <StandingRowSkeleton key={index} />
        ))}
      </div>
    </div>
  );
}

/** Mirrors a match card: date line, score row, map thumbnail. */
function MatchRowSkeleton() {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-border/60 px-4 py-3">
      <div className="space-y-2">
        <Bar className="h-3 w-56 max-w-full" />
        <div className="flex items-center gap-2">
          <Bar className="h-5 w-20" />
          <Bar className="h-5 w-16" />
          <Bar className="h-5 w-20 rounded-full" />
        </div>
      </div>
      <Bar className="h-12 w-[4.5rem] shrink-0 rounded-md" />
    </div>
  );
}

/** Mirrors the matches page: roster switch, search row, match cards. */
export function MatchListSkeleton() {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading matches">
      <Bar className="h-10 w-72 max-w-[60%] rounded-xl" />
      <Bar className="h-10 rounded-lg" />
      {Array.from({ length: 5 }, (_, index) => (
        <MatchRowSkeleton key={index} />
      ))}
    </div>
  );
}
