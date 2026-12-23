import { MessageCircle } from "lucide-react";
import { DiscordLink } from "@/components/discord-link";
import { Button } from "@/components/ui/button";

import { DISCORD_SERVER_HREF as DEFAULT_DISCORD_HREF } from "@/lib/community-links";

interface TroubleshootDiscordCtaProps {
  title: string;
  description: string;
  buttonLabel?: string;
  /** Override link target (e.g. web URL to a channel or thread). Defaults to the Discord server invite. */
  href?: string;
}

export function TroubleshootDiscordCta({
  title,
  description,
  buttonLabel = "Get help on Discord",
  href = DEFAULT_DISCORD_HREF,
}: TroubleshootDiscordCtaProps) {
  const openInNewTab = href.startsWith("http://") || href.startsWith("https://");

  return (
    <div className="rounded-2xl border border-border/60 bg-muted/10 p-5 shadow-sm sm:p-6">
      <h3 className="text-lg font-semibold text-foreground sm:text-xl">
        {title}
      </h3>
      <p className="mt-2 text-sm text-muted-foreground sm:text-base">
        {description}
      </p>
      <Button asChild className="mt-4 gap-2">
        <DiscordLink
          href={href}
          {...(openInNewTab
            ? {
                target: "_blank",
                rel: "noopener noreferrer",
              }
            : {})}
        >
          <MessageCircle className="h-4 w-4" aria-hidden />
          {buttonLabel}
        </DiscordLink>
      </Button>
    </div>
  );
}
