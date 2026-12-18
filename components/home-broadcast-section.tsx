import { HomeBroadcastVideo } from "@/components/home-broadcast-video";
import { HomeSectionHeading } from "@/components/home-section-heading";
import { HomeClientExtras } from "@/components/home/home-client-extras";
import { ScrollReveal } from "@/components/scroll-reveal";
import { VisibleMount } from "@/components/visible-mount";
import { isBroadcastActive } from "@/lib/featured-video";
import { fetchFeaturedVideoSettingsServer } from "@/lib/featured-video-server";

/** Same shape as the loaded card, so the page does not jump when it appears. */
function BroadcastSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl bg-[hsl(220_16%_8%)] shadow-xl shadow-black/25">
      <div className="flex flex-col gap-3 bg-[hsl(220_18%_11%)] px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="min-w-0">
          <div className="h-4 w-44 rounded bg-white/10" />
          <div className="mt-2 h-3 w-16 rounded bg-white/10" />
        </div>
        <div className="h-9 w-28 rounded-lg bg-white/10" />
      </div>
      <div className="relative aspect-video w-full bg-black">
        <div
          className="absolute inset-0 animate-pulse bg-white/5"
          aria-hidden
        />
      </div>
    </div>
  );
}

/**
 * The home page broadcast block. When the broadcast is off or its saved link
 * does not work, visitors see nothing at all (no heading, no error). Admins
 * still get a small note with the edit button, so they can switch it back on.
 * The page is statically cached, so that note is added in the browser.
 */
export async function HomeBroadcastSection() {
  const settings = await fetchFeaturedVideoSettingsServer();

  if (!isBroadcastActive(settings)) {
    return (
      <div className="mx-auto max-w-4xl px-3 sm:px-4 md:px-6 lg:px-8">
        <HomeClientExtras hiddenFromVisitors />
      </div>
    );
  }

  return (
    <section
      id="broadcast"
      className="relative pt-4 pb-14 sm:pt-6 sm:pb-16 md:pt-6 md:pb-20"
    >
      <div
        className="pointer-events-none absolute inset-x-0 -top-px z-10 h-8 bg-gradient-to-b from-background to-transparent sm:h-10"
        aria-hidden
      />
      <div className="relative z-20 mx-auto max-w-7xl px-3 sm:px-4 md:px-6 lg:px-8">
        <div className="mx-auto max-w-4xl">
          <ScrollReveal>
            <div className="mb-8 flex flex-col items-center gap-1.5 text-center sm:mb-10">
              <HomeSectionHeading className="mb-0 w-full">
                Broadcast
              </HomeSectionHeading>
              <HomeClientExtras />
            </div>
          </ScrollReveal>
          <div className="mt-2 sm:mt-4">
            <VisibleMount
              rootMargin="600px 0px"
              fallback={<BroadcastSkeleton />}
            >
              <HomeBroadcastVideo settings={settings} />
            </VisibleMount>
          </div>
        </div>
      </div>
    </section>
  );
}
