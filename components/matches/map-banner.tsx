import type { ReactNode } from "react";
import Image from "next/image";

import { LocalDateTime } from "@/components/local-date-time";

interface MapBannerProps {
  mapName: string;
  image: string | null;
  mode: string;
  finishedAt: string;
  /** Shown under the date, such as how the match went. */
  children?: ReactNode;
}

/**
 * The map a match was played on, beside its name, mode and date.
 * The frame has the same 3:2 shape as the pictures, so none of one is cut off.
 */
export function MapBanner({ mapName, image, mode, finishedAt, children }: MapBannerProps) {
  return (
    <div className="md:flex">
      <div className="relative aspect-[3/2] w-full overflow-hidden rounded-lg bg-muted/40 md:w-[26rem] md:shrink-0 md:self-start">
        {image ? (
          <Image
            src={image}
            // The name beside it says which map it is.
            alt=""
            fill
            // Only shown once a match is opened, at the top of it, so there is nothing to defer.
            loading="eager"
            sizes="(max-width: 767px) 100vw, 416px"
            className="object-cover"
          />
        ) : null}
      </div>
      <div className="min-w-0 space-y-1 pt-3 md:flex md:flex-1 md:flex-col md:justify-center md:pl-6 md:pt-0">
        <h2 className="text-xl font-semibold tracking-tight md:text-2xl">{mapName}</h2>
        <p className="text-sm text-muted-foreground">
          {mode} on <LocalDateTime iso={finishedAt} />
        </p>
        {children}
      </div>
    </div>
  );
}
