/**
 * Social cards drawn for one player, rivalry, comparison or match.
 *
 * The backdrops (public/og/plate.jpg and public/og/maps) come from
 * scripts/generate-og-images.ts, because this renderer cannot read webp.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";

import { OG_IMAGE_HEIGHT, OG_IMAGE_WIDTH } from "@/lib/og-images";
import { formatElo } from "@/lib/leaderboard-stats";
import { raceIconSrc, type MainRace } from "@/lib/player-race";
import type { RankedTeamId } from "@/types";

export const CARD_SIZE = { width: OG_IMAGE_WIDTH, height: OG_IMAGE_HEIGHT };
export const CARD_CONTENT_TYPE = "image/png";

/** Without this the renderer tells every cache to keep a card for a year, stats and all. */
const CARD_HEADERS = {
  "Cache-Control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
};

const INK = "#f4f1ea";
const MUTED = "#b6bfd0";
const GOLD = "#f2c66d";
/** Team 0 is RNA and team 1 is Lineage. */
const TEAM_COLORS: Record<RankedTeamId, string> = { 0: "#7fb0ff", 1: "#ff8a80" };

export interface CardPlayer {
  name: string;
  elo: number;
  rank: number | null;
  wins: number;
  losses: number;
}

/** Each path is written out so the build knows which files to ship with the card. */
function plateFile(): string {
  return path.join(process.cwd(), "public", "og", "plate.jpg");
}

function mapFile(name: string): string {
  return path.join(process.cwd(), "public", "og", "maps", name);
}

function raceFile(name: string): string {
  return path.join(process.cwd(), "public", "races", "icons", name);
}

async function dataUrl(file: string, type: "jpeg" | "png"): Promise<string> {
  return `data:image/${type};base64,${(await readFile(file)).toString("base64")}`;
}

async function render(background: string, content: React.ReactElement): Promise<ImageResponse> {
  const font = await readFile(path.join(process.cwd(), "scripts", "fonts", "Cinzel-Medium.ttf"));
  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", position: "relative", color: INK }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- rendered to a PNG, not shown in a page */}
        <img src={background} alt="" width={OG_IMAGE_WIDTH} height={OG_IMAGE_HEIGHT} />
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            position: "absolute",
            top: 150,
            left: 0,
            right: 0,
            bottom: 20,
            padding: "0 48px",
          }}
        >
          {content}
        </div>
      </div>
    ),
    {
      ...CARD_SIZE,
      headers: CARD_HEADERS,
      fonts: [{ name: "Cinzel", data: font, weight: 500, style: "normal" }],
    },
  );
}

/** Smaller type for longer text, so one line still fits. */
function fit(text: string, largest: number, room: number): number {
  return Math.min(largest, Math.floor(room / (Math.max(text.length, 1) * 0.72)));
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 340 }}>
      <div style={{ display: "flex", fontSize: 84 }}>{value}</div>
      <div style={{ display: "flex", fontSize: 44, color: MUTED }}>{label}</div>
    </div>
  );
}

export async function playerCard(
  player: CardPlayer,
  ladderName: string,
  race: MainRace | null,
): Promise<ImageResponse> {
  const icon = race
    ? await dataUrl(raceFile(path.basename(raceIconSrc(race.race, race.team))), "png")
    : null;
  return render(
    await dataUrl(plateFile(), "jpeg"),
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
      <div style={{ display: "flex", alignItems: "center", marginBottom: 56 }}>
        {icon ? (
          // eslint-disable-next-line @next/next/no-img-element -- rendered to a PNG
          <img src={icon} alt="" width={132} height={132} style={{ marginRight: 32 }} />
        ) : null}
        <div style={{ display: "flex", fontSize: fit(player.name, 112, icon ? 900 : 1080) }}>
          {player.name}
        </div>
      </div>
      <div style={{ display: "flex" }}>
        <Stat value={player.rank ? `#${player.rank}` : "-"} label={`${ladderName} rank`} />
        <Stat value={formatElo(player.elo)} label="Elo" />
        <Stat value={`${player.wins}–${player.losses}`} label="Record" />
      </div>
    </div>,
  );
}

export interface RivalCardSide {
  name: string;
  elo: number;
  /** Meetings this player's team won. */
  wins: number;
}

function Kicker({ children }: { children: string }) {
  return <div style={{ display: "flex", fontSize: 34, letterSpacing: 8, color: MUTED }}>{children}</div>;
}

/** A head to head: the two series scores are the picture. The leader goes on the left. */
export async function rivalryCard(
  players: readonly [RivalCardSide, RivalCardSide],
  meetings: number,
): Promise<ImageResponse> {
  const sides = players[1].wins > players[0].wins ? [players[1], players[0]] : [players[0], players[1]];
  const leads = sides[0].wins > sides[1].wins;
  return render(
    await dataUrl(plateFile(), "jpeg"),
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
      <Kicker>RIVALRY</Kicker>
      <div style={{ display: "flex", alignItems: "center", marginTop: 12 }}>
        {sides.map((side, index) => (
          <div key={index} style={{ display: "flex", alignItems: "center" }}>
            {index === 1 ? (
              <div style={{ display: "flex", width: 120, justifyContent: "center", fontSize: 96, color: MUTED }}>
                –
              </div>
            ) : null}
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 480 }}>
              <div style={{ display: "flex", alignItems: "center", height: 80, fontSize: fit(side.name, 64, 470) }}>
                {side.name}
              </div>
              <div style={{ display: "flex", fontSize: 180, lineHeight: 1, color: index === 0 && leads ? GOLD : INK }}>
                {String(side.wins)}
              </div>
              <div style={{ display: "flex", fontSize: 36, color: MUTED }}>{`${formatElo(side.elo)} Elo`}</div>
            </div>
          </div>
        ))}
      </div>
      <div style={{ display: "flex", fontSize: 40, marginTop: 20 }}>
        {meetings === 1 ? "1 meeting on opposing teams" : `${meetings} meetings on opposing teams`}
      </div>
    </div>,
  );
}

export interface ComparisonCardRow {
  label: string;
  /** One per player, in the order of `names`. */
  cells: { text: string; highest: boolean }[];
}

/** Two to four players as columns of a stat table. */
export async function comparisonCard(
  names: readonly string[],
  rows: readonly ComparisonCardRow[],
  scope: string,
): Promise<ImageResponse> {
  const labelWidth = 300;
  const column = Math.floor(800 / names.length);
  return render(
    await dataUrl(plateFile(), "jpeg"),
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
      <Kicker>{`COMPARE · ${scope.toUpperCase()}`}</Kicker>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          marginTop: 16,
          padding: "4px 24px",
          borderRadius: 20,
          background: "rgba(2, 6, 23, 0.72)",
          border: "2px solid rgba(182, 191, 208, 0.25)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", height: 76 }}>
          <div style={{ display: "flex", width: labelWidth }} />
          {names.map((name, index) => (
            <div
              key={index}
              style={{ display: "flex", justifyContent: "center", width: column, fontSize: fit(name, 48, column - 16) }}
            >
              {name}
            </div>
          ))}
        </div>
        {rows.map((row) => (
          <div
            key={row.label}
            style={{ display: "flex", alignItems: "center", height: 66, borderTop: "2px solid rgba(182, 191, 208, 0.18)" }}
          >
            <div style={{ display: "flex", width: labelWidth, fontSize: 34, color: MUTED }}>{row.label}</div>
            {row.cells.map((cell, index) => (
              <div
                key={index}
                style={{ display: "flex", justifyContent: "center", width: column, fontSize: 44, color: cell.highest ? GOLD : INK }}
              >
                {cell.text}
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>,
  );
}

export async function matchCard({
  mapImage,
  title,
  kind,
  when,
  teams,
}: {
  /** File name of the map art, such as map_lobby.jpg, or null for the plain backdrop. */
  mapImage: string | null;
  title: string;
  kind: string;
  when: string;
  /** Winner first. */
  teams: readonly { team: RankedTeamId; name: string; score: number }[];
}): Promise<ImageResponse> {
  const background = mapImage
    ? await dataUrl(mapFile(mapImage), "jpeg").catch(async () => dataUrl(plateFile(), "jpeg"))
    : await dataUrl(plateFile(), "jpeg");
  const [first, second] = teams;
  return render(
    background,
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
      <div style={{ display: "flex", fontSize: fit(title, 108, 1080) }}>{title}</div>
      <div style={{ display: "flex", fontSize: 44, marginTop: 4 }}>{kind}</div>
      <div style={{ display: "flex", fontSize: 40, color: MUTED }}>{when}</div>
      <div style={{ display: "flex", alignItems: "center", fontSize: 80, marginTop: 32 }}>
        <div style={{ display: "flex", color: TEAM_COLORS[first.team] }}>{`${first.name} ${first.score}`}</div>
        <div style={{ display: "flex", margin: "0 32px", color: MUTED }}>–</div>
        <div style={{ display: "flex", color: TEAM_COLORS[second.team] }}>{`${second.name} ${second.score}`}</div>
      </div>
    </div>,
  );
}
