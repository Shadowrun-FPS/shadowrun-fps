const DEFAULT_MAX = 16;

/** Short label for cramped compare UI. Full name stays on title/aria. */
export function compactDisplayName(name: string, maxLength = DEFAULT_MAX): string {
  const trimmed = name.trim().replace(/\s+/g, " ");
  if (!trimmed) return "Player";
  const chars = [...trimmed];
  if (chars.length <= maxLength) return trimmed;
  return `${chars.slice(0, Math.max(1, maxLength - 1)).join("")}…`;
}
