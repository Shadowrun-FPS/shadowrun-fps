"use client";

import type { MouseEventHandler } from "react";
import Link from "next/link";
import { Download } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface DownloadButtonProps {
  /** Defaults to the launcher page. Paths inside the site use client navigation. */
  href?: string;
  /** Text next to the icon. */
  label?: string;
  ariaLabel?: string;
  /** Nav bar uses `sm`, the hero and bento card use `lg`. */
  size?: "sm" | "default" | "lg";
  ariaCurrent?: "page";
  className?: string;
  onClick?: MouseEventHandler<HTMLAnchorElement>;
}

/**
 * Every Download button on the site. Shape and hover live in the `download`
 * Button variant, so callers only choose size and width.
 */
export function DownloadButton({
  href = "/download",
  label = "Download",
  ariaLabel,
  size = "lg",
  ariaCurrent,
  className,
  onClick,
}: DownloadButtonProps) {
  const content = (
    <>
      <Download aria-hidden="true" />
      {label}
    </>
  );
  return (
    <Button
      asChild
      variant="download"
      size={size}
      className={cn(size === "lg" && "h-12 px-8 text-base", className)}
    >
      {href.startsWith("/") ? (
        <Link href={href} aria-label={ariaLabel} aria-current={ariaCurrent} onClick={onClick}>
          {content}
        </Link>
      ) : (
        <a href={href} aria-label={ariaLabel} onClick={onClick}>
          {content}
        </a>
      )}
    </Button>
  );
}

const ENABLE_DOWNLOAD_PAGE = process.env.NEXT_PUBLIC_ENABLE_DOWNLOAD_PAGE === "true";

/** Home hero and bento card: the full-width launcher button, or the install guide when downloads are off. */
export default function HeroDownloadButton() {
  return (
    <DownloadButton
      label={ENABLE_DOWNLOAD_PAGE ? "Download launcher" : "PC install guide"}
      ariaLabel={
        ENABLE_DOWNLOAD_PAGE ? "Download Shadowrun FPS launcher" : "Go to PC installation guide"
      }
      className="w-full"
    />
  );
}
