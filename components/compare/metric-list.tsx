import { Fragment } from "react";

import {
  CompareLabelHead,
  ComparePlayerHead,
  CompareRowLabel,
  CompareTableFrame,
  ShareBar,
} from "@/components/compare/compare-table";
import type { MetricGroup, MetricRow } from "@/types/compare";

export interface ComparePerson {
  id: string;
  name: string;
  matches: number;
}

const GROUP_ORDER: MetricGroup[] = ["overview", "combat", "support", "details"];

const GROUP_LABEL: Record<MetricGroup, string> = {
  overview: "Overview",
  combat: "Combat",
  support: "Support",
  details: "Details",
};

export function ComparisonTable({
  rows,
  people,
  onSelectPlayer,
}: {
  rows: MetricRow[];
  people: ComparePerson[];
  onSelectPlayer?: (playerId: string) => void;
}) {
  const groups = GROUP_ORDER.map((id) => ({
    id,
    label: GROUP_LABEL[id],
    rows: rows.filter((row) => row.group === id),
  })).filter((group) => group.rows.length > 0);
  const compactNames = people.length >= 3;
  if (groups.length === 0 || people.length === 0) return null;

  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold tracking-tight">Stats</h2>
      <CompareTableFrame>
        <thead>
          <tr className="text-left">
            <CompareLabelHead>Statistic</CompareLabelHead>
            {people.map((person) => (
              <ComparePlayerHead
                key={person.id}
                name={person.name}
                compact={compactNames}
                onSelect={onSelectPlayer ? () => onSelectPlayer(person.id) : undefined}
              />
            ))}
          </tr>
        </thead>
        <tbody>
          {groups.map((group) => (
            <Fragment key={group.id}>
              <tr>
                <th
                  colSpan={people.length + 1}
                  className="border-t border-border/40 bg-muted px-2 py-2 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground md:px-3"
                >
                  {group.label}
                </th>
              </tr>
              {group.rows.map((row) => (
                <tr key={row.id} className="border-t border-border/40">
                  <CompareRowLabel title={row.definition}>
                    <span>{row.name}</span>
                    <span className="sr-only">{row.definition}</span>
                  </CompareRowLabel>
                  {row.cells.map((cell, index) => (
                    <td key={cell.playerId} className="px-1.5 py-2 md:px-3 md:py-2.5">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="min-w-0">
                          <span className="block break-words text-xs font-semibold tabular-nums md:text-sm">
                            {cell.text}
                          </span>
                          {cell.detail ? (
                            <span className="block text-[0.7rem] font-normal tabular-nums text-muted-foreground">
                              {cell.detail}
                            </span>
                          ) : null}
                        </span>
                        {cell.bar != null ? <ShareBar index={index} value={cell.bar} /> : null}
                      </div>
                      <p className="sr-only">{cell.accessibleText}</p>
                    </td>
                  ))}
                </tr>
              ))}
            </Fragment>
          ))}
        </tbody>
      </CompareTableFrame>
    </section>
  );
}
