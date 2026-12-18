/**
 * Serializes structured data for a `<script type="application/ld+json">` tag.
 *
 * Plain `JSON.stringify` leaves `<` as it is, so a string containing `</script>`
 * (a player name, say) would close the tag early and the rest would run as page
 * script. Escaping `<`, `>` and `&` keeps the output valid JSON that parsers
 * read back as the original text, and it can never end the tag.
 */
export function jsonLd(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}
