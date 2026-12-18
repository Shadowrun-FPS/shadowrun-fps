import Link from "next/link";
import { BroadcastEmbed } from "@/components/broadcast-embed";
import {
  buildFeaturedEmbedUrl,
  extractYouTubeVideoId,
  type FeaturedVideoSettings,
} from "@/lib/featured-video";

const DEFAULT_WATCH_MORE_HREF =
  process.env.NEXT_PUBLIC_FEATURED_VIDEO_MORE_URL ||
  "https://www.youtube.com/results?search_query=shadowrun+fps+community";

/**
 * The broadcast card. The title is whatever an admin typed in the form; the
 * "Watch more" link is theirs too, and falls back to the site default.
 * The caller only renders this for a working source.
 */
export function HomeBroadcastVideo({
  settings,
}: {
  settings: FeaturedVideoSettings;
}) {
  const embedUrl = buildFeaturedEmbedUrl(settings);
  if (!embedUrl) return null;

  const isYouTube = settings.type === "youtube";
  const title = settings.title?.trim() || "Community highlight";
  const youtubeVideoId = isYouTube
    ? extractYouTubeVideoId(settings.youtubeUrl)
    : "";
  const watchMoreHref = settings.moreUrl?.trim() || DEFAULT_WATCH_MORE_HREF;

  return (
    <div className="overflow-hidden rounded-2xl bg-[hsl(220_16%_8%)] shadow-xl shadow-black/25">
      <div className="flex flex-col gap-3 bg-[hsl(220_18%_11%)] px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold text-foreground sm:text-base">
            {title}
          </h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {isYouTube ? "YouTube" : "Twitch"}
          </p>
        </div>
        <Link
          href={watchMoreHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex shrink-0 items-center justify-center rounded-lg bg-white/[0.06] px-4 py-2 text-sm font-medium text-foreground transition-[background-color,transform] duration-150 hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary active:scale-[0.97] motion-reduce:active:scale-100"
        >
          Watch more
          <span className="sr-only"> (opens in a new tab)</span>
        </Link>
      </div>

      <div className="relative bg-black">
        <BroadcastEmbed
          type={isYouTube ? "youtube" : "twitch"}
          embedUrl={embedUrl}
          title={title}
          youtubeVideoId={youtubeVideoId || undefined}
          twitchChannel={isYouTube ? undefined : settings.twitchChannel}
        />
      </div>
    </div>
  );
}
