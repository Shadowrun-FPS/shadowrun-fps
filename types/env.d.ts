/**
 * Typed environment variables (NEXT_PUBLIC_* are inlined at build time).
 * Add new social or public env keys here for editor hints and type safety.
 */
declare namespace NodeJS {
  interface ProcessEnv {
    /** Web URL for Discord (e.g. invite link). */
    NEXT_PUBLIC_SOCIAL_DISCORD?: string;
    /** Optional deep link to open Discord in the app (e.g. discord://...). Used as the first attempt for Discord UI links. */
    NEXT_PUBLIC_SOCIAL_DISCORD_APP?: string;
    NEXT_PUBLIC_SOCIAL_TIKTOK?: string;
    NEXT_PUBLIC_SOCIAL_YOUTUBE?: string;
    NEXT_PUBLIC_SOCIAL_TWITTER?: string;
    NEXT_PUBLIC_SOCIAL_TWITCH?: string;
    NEXT_PUBLIC_SOCIAL_INSTAGRAM?: string;
    NEXT_PUBLIC_SOCIAL_FACEBOOK?: string;
    NEXT_PUBLIC_SOCIAL_RUMBLE?: string;
    /** Server-only ranked leaderboard URL. Never expose to the client. */
    RANKED_LEADERBOARD_URL?: string;
    /** Server-only ranked match history URL. Never expose to the client. */
    RANKED_MATCHES_URL?: string;
    /** Optional extra hosts (comma-separated) allowed for the ranked URLs. */
    RANKED_LEADERBOARD_HOSTS?: string;
    /** Optional bearer token for a future read-only REST API. Server-only. */
    RANKED_LEADERBOARD_TOKEN?: string;
  }
}
