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

export const CARD_SIZE = { width: OG_IMAGE_WIDTH, height: OG_IMAGE_HEIGHT };
export const CARD_CONTENT_TYPE = "image/png";

/** Without this the renderer tells every cache to keep a card for a year, stats and all. */
const CARD_HEADERS = {
  "Cache-Control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
};

const INK = "#f4f1ea";
const MUTED = "#b6bfd0";
const TEAM_COLORS = { rna: "#7fb0ff", lineage: "#ff8a80" } as const;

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

/** Two to four players side by side. `headline` is the series score of a rivalry. */
export async function versusCard(
  players: readonly CardPlayer[],
  headline: string,
): Promise<ImageResponse> {
  const pair = players.length === 2;
  const column = pair ? 470 : Math.floor(1100 / players.length);
  return render(
    await dataUrl(plateFile(), "jpeg"),
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
      <div style={{ display: "flex", alignItems: "center" }}>
        {players.map((player, index) => (
          <div key={index} style={{ display: "flex", alignItems: "center" }}>
            {pair && index === 1 ? (
              <div style={{ display: "flex", width: 110, justifyContent: "center", fontSize: 48, color: MUTED }}>
                vs
              </div>
            ) : null}
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: column }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  height: 96,
                  fontSize: fit(player.name, pair ? 76 : 52, column - 20),
                }}
              >
                {player.name}
              </div>
              <div style={{ display: "flex", fontSize: pair ? 72 : 56, marginTop: 8 }}>
                {formatElo(player.elo)}
              </div>
              <div style={{ display: "flex", fontSize: 38, color: MUTED }}>Elo</div>
              <div style={{ display: "flex", fontSize: pair ? 46 : 40, color: MUTED, marginTop: 8 }}>
                {`${player.wins}–${player.losses}`}
              </div>
            </div>
          </div>
        ))}
      </div>
      <div style={{ display: "flex", fontSize: 52, marginTop: 28 }}>{headline}</div>
    </div>,
  );
}

export async function matchCard({
  mapImage,
  title,
  detail,
  lineage,
  rna,
}: {
  /** File name of the map art, such as map_lobby.jpg, or null for the plain backdrop. */
  mapImage: string | null;
  title: string;
  detail: string;
  lineage: number;
  rna: number;
}): Promise<ImageResponse> {
  const background = mapImage
    ? await dataUrl(mapFile(mapImage), "jpeg").catch(async () => dataUrl(plateFile(), "jpeg"))
    : await dataUrl(plateFile(), "jpeg");
  return render(
    background,
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
      <div style={{ display: "flex", fontSize: fit(title, 108, 1080) }}>{title}</div>
      <div style={{ display: "flex", fontSize: 44, color: INK, marginTop: 4 }}>{detail}</div>
      <div style={{ display: "flex", alignItems: "center", fontSize: 76, marginTop: 56 }}>
        <div style={{ display: "flex", color: TEAM_COLORS.lineage }}>{`Lineage ${lineage}`}</div>
        <div style={{ display: "flex", margin: "0 32px", color: MUTED }}>–</div>
        <div style={{ display: "flex", color: TEAM_COLORS.rna }}>{`${rna} RNA`}</div>
      </div>
    </div>,
  );
}
