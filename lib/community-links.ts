/** Web invite for the Shadowrun FPS Discord server. */
export const DISCORD_INVITE_HREF = "https://discord.gg/Ud679Q4HDq" as const;

/** Deep link that opens the same invite in the Discord app. */
export const DISCORD_APP_HREF =
  "discord://discord.com/invite/Ud679Q4HDq" as const;

/**
 * Preferred Discord destination for UI links. The click handler tries the app
 * first, then falls back to this web invite.
 */
export const DISCORD_SERVER_HREF = DISCORD_INVITE_HREF;

const DISCORD_WEB_HOSTS = new Set([
  "discord.gg",
  "discord.com",
  "discordapp.com",
  "www.discord.com",
  "www.discordapp.com",
]);

function inviteAppHref(inviteCode: string): string {
  return `discord://discord.com/invite/${inviteCode}`;
}

/**
 * Converts a Discord web URL into a `discord://` app link when the path is an
 * invite or channel. Returns undefined when the URL cannot be opened in-app.
 */
export function getDiscordAppHref(webHref: string): string | undefined {
  const trimmedHref = webHref.trim();
  if (trimmedHref.startsWith("discord://")) {
    return trimmedHref;
  }

  try {
    const url = new URL(trimmedHref);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return undefined;
    }

    const hostname = url.hostname.toLowerCase();
    if (!DISCORD_WEB_HOSTS.has(hostname)) {
      return undefined;
    }

    const pathParts = url.pathname.split("/").filter(Boolean);

    if (hostname === "discord.gg") {
      const inviteCode = pathParts[0];
      return inviteCode ? inviteAppHref(inviteCode) : undefined;
    }

    if (pathParts[0] === "invite" && pathParts[1]) {
      return inviteAppHref(pathParts[1]);
    }

    if (pathParts[0] === "channels" && pathParts[1]) {
      const channelPath = pathParts.slice(1).join("/");
      return `discord://discord.com/channels/${channelPath}`;
    }
  } catch {
    return undefined;
  }

  return undefined;
}
