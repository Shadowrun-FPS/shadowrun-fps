"use client";

import {
  forwardRef,
  memo,
  useCallback,
  type AnchorHTMLAttributes,
  type MouseEvent,
} from "react";

import {
  DISCORD_INVITE_HREF,
  getDiscordAppHref,
} from "@/lib/community-links";

const APP_OPEN_FALLBACK_MS = 1200;

interface DiscordLinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  href?: string;
  /** Optional `discord://` override. Derived from `href` when omitted. */
  appHref?: string;
}

function openDiscordAppOrFallback(
  appHref: string,
  webHref: string,
  openWebInNewTab: boolean,
) {
  let didLeavePage = false;

  const markLeftPage = () => {
    didLeavePage = true;
  };

  const handleVisibilityChange = () => {
    if (document.hidden) {
      markLeftPage();
    }
  };

  window.addEventListener("pagehide", markLeftPage);
  document.addEventListener("visibilitychange", handleVisibilityChange);

  const appFrame = document.createElement("iframe");
  appFrame.style.display = "none";
  appFrame.src = appHref;
  document.body.appendChild(appFrame);

  window.setTimeout(() => {
    window.removeEventListener("pagehide", markLeftPage);
    document.removeEventListener("visibilitychange", handleVisibilityChange);
    appFrame.remove();

    if (didLeavePage || document.hidden) {
      return;
    }

    if (openWebInNewTab) {
      const fallbackTab = window.open(webHref, "_blank", "noopener,noreferrer");
      if (!fallbackTab) {
        window.location.assign(webHref);
      }
      return;
    }

    window.location.assign(webHref);
  }, APP_OPEN_FALLBACK_MS);
}

/** Opens Discord in the app when possible, otherwise uses the web URL. */
export const DiscordLink = memo(
  forwardRef<HTMLAnchorElement, DiscordLinkProps>(function DiscordLink(
    {
      href = DISCORD_INVITE_HREF,
      appHref,
      onClick,
      target,
      rel,
      ...props
    },
    ref,
  ) {
    const webHref = href.startsWith("discord://") ? DISCORD_INVITE_HREF : href;
    const resolvedAppHref = appHref ?? getDiscordAppHref(href);

    const handleClick = useCallback(
      (event: MouseEvent<HTMLAnchorElement>) => {
        onClick?.(event);
        if (event.defaultPrevented || !resolvedAppHref) {
          return;
        }
        if (event.button !== 0) {
          return;
        }
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
          return;
        }

        event.preventDefault();
        openDiscordAppOrFallback(
          resolvedAppHref,
          webHref,
          target === "_blank",
        );
      },
      [onClick, resolvedAppHref, target, webHref],
    );

    return (
      <a
        ref={ref}
        href={webHref}
        target={target}
        rel={rel ?? (target === "_blank" ? "noopener noreferrer" : undefined)}
        onClick={handleClick}
        {...props}
      />
    );
  }),
);
