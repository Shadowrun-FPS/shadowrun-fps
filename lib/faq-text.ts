/** Reading the text of troubleshooting entries. Pure, so it can be tested. */

export interface TextPart {
  text: string;
  /** A command, program or path that readers will want to copy. */
  isCommand: boolean;
}

// In order: text between backticks, then the commands and Windows paths the entries use.
const COMMAND_PATTERN =
  /`[^`]+`|\bsfc ?\/scannow\b|\bservices\.msc\b|\bregedit\b|[A-Z]:\\(?:[\w.-]+(?: [\w.-]+)*\\)*[\w.-]*\w|%\w+%(?:\\[\w.-]*\w)*/g;

export function splitCommands(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let end = 0;
  for (const match of text.matchAll(COMMAND_PATTERN)) {
    const start = match.index ?? 0;
    if (start > end) parts.push({ text: text.slice(end, start), isCommand: false });
    parts.push({ text: match[0].replace(/^`|`$/g, ""), isCommand: true });
    end = start + match[0].length;
  }
  if (end < text.length) parts.push({ text: text.slice(end), isCommand: false });
  return parts;
}

/** True for fixes that only apply to the original Games for Windows Live release. */
export function isGfwlFix(faq: { title?: string; content?: string; list?: string[] }): boolean {
  return /gfwl|games for windows|xlive/i.test(
    [faq.title, faq.content, ...(faq.list ?? [])].join(" ")
  );
}

/** The chosen version, or for entries saved before there was a choice, one read from the words. */
export function faqVersion(faq: {
  version?: "main" | "gfwl";
  title?: string;
  content?: string;
  list?: string[];
}): "main" | "gfwl" {
  return faq.version ?? (isGfwlFix(faq) ? "gfwl" : "main");
}

/** The steps in pasted text: one per line, without its bullet or number. */
export function splitPastedSteps(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:[-*\u2022]|\d{1,2}[.)])\s+/, "").trim())
    .filter(Boolean);
}
