/** Longest avatar URL accepted from the ranked export. */
const MAX_AVATAR_URL_LENGTH = 512;

/**
 * Accept only plain https image URLs from the upstream JSON.
 * Anything else (other schemes, credentials, junk) becomes null.
 */
export function parseAvatarUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > MAX_AVATAR_URL_LENGTH) return null;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "https:" || url.username || url.password) return null;
    return url.toString();
  } catch {
    return null;
  }
}
