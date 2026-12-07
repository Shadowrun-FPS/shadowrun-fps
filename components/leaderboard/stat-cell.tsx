import type { ReactNode } from "react";

interface StatCellProps {
  label: ReactNode;
  value: string;
}

export function StatCell({ label, value }: StatCellProps) {
  return (
    <div className="rounded-lg border border-border/60 bg-muted/30 px-3 py-2">
      <p className="text-[0.65rem] font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <p className="mt-0.5 text-sm font-semibold tabular-nums">{value}</p>
    </div>
  );
}
