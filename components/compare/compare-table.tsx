import type { ReactNode } from "react";

import { COMPARE_BAR_CLASS } from "@/lib/compare/config";
import { compactDisplayName } from "@/lib/compare/names";
import { cn } from "@/lib/utils";

// Keep these literals in a scanned file so Tailwind emits the player colors.
// bg-compare-1 bg-compare-2 bg-compare-3 bg-compare-4
// text-compare-1 text-compare-2 text-compare-3 text-compare-4

export const COMPARE_STICKY_TOP =
  "sticky top-[calc(3.5rem+env(safe-area-inset-top))] sm:top-[calc(4rem+env(safe-area-inset-top))]";

export function CompareTableFrame({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-xl border border-border/60 bg-card">
      <table className="w-full table-fixed border-separate border-spacing-0 text-sm">{children}</table>
    </div>
  );
}

export function ShareBar({ index, value }: { index: number; value: number }) {
  return (
    <span
      className="hidden h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-muted md:block"
      aria-hidden="true"
    >
      <span
        className={cn("block h-2 rounded-full", COMPARE_BAR_CLASS[index] ?? COMPARE_BAR_CLASS[0])}
        style={{ width: `${Math.round(value * 100)}%` }}
      />
    </span>
  );
}

export function PersonName({ name, compact }: { name: string; compact: boolean }) {
  const label = compactDisplayName(name, compact ? 16 : 24);
  return (
    <span
      className={cn(
        "min-w-0",
        compact
          ? "inline-block max-h-[6.5rem] overflow-hidden text-ellipsis whitespace-nowrap text-xs [writing-mode:vertical-rl] rotate-180 md:block md:max-h-none md:truncate md:text-sm md:[writing-mode:horizontal-tb] md:rotate-0"
          : "block truncate",
      )}
      title={name}
    >
      {label}
    </span>
  );
}

export function CompareLabelHead({ children }: { children: ReactNode }) {
  return (
    <th
      className={cn(
        COMPARE_STICKY_TOP,
        "left-0 z-30 w-[30%] min-w-0 bg-card px-2 py-3 text-left font-medium text-muted-foreground shadow-[1px_1px_0_0_hsl(var(--border))] sm:w-[22%] md:px-3",
      )}
    >
      {children}
    </th>
  );
}

export function ComparePlayerHead({
  name,
  compact,
  onSelect,
}: {
  name: string;
  compact: boolean;
  onSelect?: () => void;
}) {
  const label = <PersonName name={name} compact={compact} />;
  return (
    <th
      className={cn(
        COMPARE_STICKY_TOP,
        "z-20 bg-card px-1.5 py-3 font-semibold shadow-[0_1px_0_0_hsl(var(--border))] md:px-3",
        compact && "align-bottom md:align-middle",
      )}
    >
      {onSelect ? (
        <button
          type="button"
          onClick={onSelect}
          className="max-w-full text-left underline-offset-4 hover:underline"
          aria-label={`Open stats for ${name}`}
        >
          {label}
        </button>
      ) : (
        label
      )}
    </th>
  );
}

export function CompareRowLabel({
  children,
  title,
}: {
  children: ReactNode;
  title?: string;
}) {
  return (
    <th
      scope="row"
      title={title}
      className="sticky left-0 z-10 min-w-0 bg-card px-2 py-2 text-left text-xs font-medium leading-tight shadow-[1px_0_0_0_hsl(var(--border))] md:px-3 md:py-2.5 md:text-sm"
    >
      {children}
    </th>
  );
}
