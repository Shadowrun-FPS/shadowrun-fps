import type { ReactNode } from "react";
import { ChevronRight, Gamepad2 } from "lucide-react";
import { DiscordLink } from "@/components/discord-link";
import DownloadButton from "@/components/download-button";
import { Button } from "@/components/ui/button";
import { HomeSectionHeading } from "@/components/home-section-heading";
import { cn } from "@/lib/utils";

import { DISCORD_SERVER_HREF as DISCORD_HREF } from "@/lib/community-links";

const XBOX_STORE_HREF =
  "https://www.xbox.com/en-us/games/store/Shadowrun/BSNJBK3GBDT3";

function BentoCard({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "relative flex h-full flex-col p-6 sm:p-8",
        className
      )}
    >
      {children}
    </div>
  );
}

export function HomeBento() {
  return (
    <div className="mx-auto max-w-5xl">
      <HomeSectionHeading id="getting-started">
        Getting Started
      </HomeSectionHeading>

      <div className="flex min-w-0 flex-col gap-4 lg:gap-5">
        <div className="grid min-w-0 gap-4 lg:grid-cols-2 lg:items-stretch lg:gap-5">
          <BentoCard className="justify-between">
            <div>
              <h3 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                Install & jump in
              </h3>
              <p className="mt-2 max-w-xl text-sm text-muted-foreground sm:text-base">
                Grab the launcher - all you need to run Shadowrun FPS.
              </p>
            </div>
            <div className="mt-6 w-full max-w-md">
              <DownloadButton />
            </div>
          </BentoCard>

          <BentoCard className="justify-between">
            <div>
              <h3 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                Get it on the Xbox Store
              </h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Purchase Shadowrun for Xbox consoles through the Microsoft
                Store - backward compatible on modern Xbox hardware.
              </p>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground/90">
                Note: The Xbox release is capped at 30 FPS, including on all newer
                Xbox consoles.
              </p>
            </div>
            {/* Same shape, hover and press as the launcher button beside it, in Xbox green. */}
            <Button
              asChild
              variant="download"
              size="lg"
              className="mt-6 h-12 w-full max-w-md bg-[var(--xbox-brand)] px-8 text-base text-white"
            >
              <a
                href={XBOX_STORE_HREF}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Buy on Xbox (opens in a new tab)"
              >
                <Gamepad2 aria-hidden="true" />
                Buy on Xbox
              </a>
            </Button>
          </BentoCard>
        </div>

        <div className="mx-auto flex max-w-lg flex-col items-center px-6 py-8 text-center sm:px-8">
          <h3 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Discord
          </h3>
          <p className="mt-2 text-sm text-muted-foreground sm:text-base">
            The main hub for finding matches and support.
          </p>
          <Button
            asChild
            variant="ghost"
            size="lg"
            className="group mt-6 h-12 px-8 text-base text-foreground"
          >
            <DiscordLink href={DISCORD_HREF}>
              Join the server
              <ChevronRight
                className="transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </DiscordLink>
          </Button>
        </div>
      </div>
    </div>
  );
}
