export type FeaturedVideoType = "none" | "youtube" | "twitch";

export interface FeaturedVideoSettings {
  type: FeaturedVideoType;
  youtubeUrl: string;
  twitchChannel: string;
  title: string;
  /** Where "Watch more" goes. Empty uses the site default. */
  moreUrl?: string;
  /** ISO date string when admin last saved featured video settings */
  lastUpdated?: string | null;
}

/** True when the saved settings give a playable embed. Otherwise the section stays hidden. */
export function isBroadcastActive(settings: FeaturedVideoSettings): boolean {
  return buildFeaturedEmbedUrl(settings) !== "";
}

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
const YOUTUBE_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "youtube-nocookie.com",
  "www.youtube-nocookie.com",
]);

/**
 * The 11-character video ID from a YouTube link, or "" when there is none.
 * Reads watch, youtu.be, embed, shorts, live and /v/ links (also m. and music.)
 * and a bare ID. The ID is always checked, so it is safe to place in a URL.
 */
export function extractYouTubeVideoId(input: string): string {
  const text = (input ?? "").trim();
  if (!text) return "";
  if (YOUTUBE_ID.test(text)) return text;

  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return "";
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return "";

  const host = url.hostname.toLowerCase();
  const segments = url.pathname.split("/").filter(Boolean);
  let candidate = "";
  if (host === "youtu.be") {
    candidate = segments[0] ?? "";
  } else if (YOUTUBE_HOSTS.has(host)) {
    const [first, second] = segments;
    if (first === "watch") candidate = url.searchParams.get("v") ?? "";
    else if (first === "embed" || first === "shorts" || first === "live" || first === "v") {
      candidate = second ?? "";
    }
  }
  return YOUTUBE_ID.test(candidate) ? candidate : "";
}

/** Canonical watch link for a video ID. */
export function youTubeWatchUrl(videoId: string): string {
  return `https://www.youtube.com/watch?v=${videoId}`;
}

export function getYouTubeEmbedUrl(url: string): string {
  const videoId = extractYouTubeVideoId(url);
  if (!videoId) return "";
  return `https://www.youtube-nocookie.com/embed/${videoId}?rel=0`;
}

const TWITCH_CHANNEL = /^[a-z0-9_]{4,25}$/;

/**
 * A Twitch channel name from a name, @name or twitch.tv link, lowercased.
 * Returns "" when it is not a valid channel name.
 */
export function parseTwitchChannel(input: string): string {
  let text = (input ?? "").trim().replace(/^@/, "");
  const link = text.match(/^(?:https?:\/\/)?(?:www\.|m\.)?twitch\.tv\/([^/?#\s]+)/i);
  if (link) text = link[1];
  text = text.toLowerCase();
  return TWITCH_CHANNEL.test(text) ? text : "";
}

/** A normalized https link, or "" when the text is not one. */
export function parseHttpsUrl(input: string): string {
  const text = (input ?? "").trim();
  if (!text) return "";
  try {
    const url = new URL(text);
    return url.protocol === "https:" ? url.toString() : "";
  } catch {
    return "";
  }
}

/** Hostnames allowed as Twitch `parent` (hostname only, no port). */
export function getTwitchParentHostnames(hostname: string): string[] {
  const normalized = hostname.split(":")[0]?.toLowerCase() ?? "shadowrunfps.com";
  const parents = new Set<string>([normalized]);
  if (process.env.NODE_ENV === "development") {
    parents.add("localhost");
    parents.add("127.0.0.1");
  }
  return Array.from(parents);
}

/**
 * Used when the user activates the click-to-play facade so the embedded player
 * starts immediately (same gesture), avoiding a second click inside YouTube/Twitch.
 */
export function withEmbedAutoplayOnActivation(
  embedUrl: string,
  type: "youtube" | "twitch"
): string {
  try {
    const url = new URL(embedUrl);
    if (type === "youtube") {
      url.searchParams.set("autoplay", "1");
      url.searchParams.set("playsinline", "1");
    } else {
      url.searchParams.set("autoplay", "true");
    }
    return url.toString();
  } catch {
    return embedUrl;
  }
}

export function getTwitchEmbedUrl(
  channel: string,
  hostname: string = "www.shadowrunfps.com",
  options: { preview?: boolean } = {}
): string {
  const cleanChannel = parseTwitchChannel(channel);
  if (!cleanChannel) return "";
  const parents = getTwitchParentHostnames(hostname);
  const params = new URLSearchParams();
  params.set("channel", cleanChannel);
  // The admin preview must never start a stream, and never with sound.
  params.set("muted", options.preview ? "true" : "false");
  if (options.preview) params.set("autoplay", "false");
  for (const parent of parents) {
    params.append("parent", parent);
  }
  return `https://player.twitch.tv/?${params.toString()}`;
}

export function buildFeaturedEmbedUrl(
  settings: FeaturedVideoSettings
): string {
  if (settings.type === "youtube" && settings.youtubeUrl) {
    return getYouTubeEmbedUrl(settings.youtubeUrl);
  }
  if (settings.type === "twitch" && settings.twitchChannel) {
    const hostname = process.env.NEXT_PUBLIC_SITE_URL
      ? new URL(process.env.NEXT_PUBLIC_SITE_URL).hostname
      : "www.shadowrunfps.com";
    return getTwitchEmbedUrl(settings.twitchChannel, hostname);
  }
  return "";
}
