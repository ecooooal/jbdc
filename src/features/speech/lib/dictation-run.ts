/**
 * The diagnostics row's pure parts. The engine reports one `DictationRun` per
 * recording; what a long final text reads as in the strip and in logcat is
 * decided here, away from the recognizer and the screen.
 */

/** The raw final text keeps this many characters; the run carries the full count. */
export const RAW_FINAL_PREVIEW_CHARACTERS = 160;

/** The raw final text as the strip shows it: trimmed, and elided past the cap. */
export function rawFinalPreview(text: string): string {
  const characters = [...text.trim()];

  if (characters.length <= RAW_FINAL_PREVIEW_CHARACTERS) return characters.join("");

  return `${characters.slice(0, RAW_FINAL_PREVIEW_CHARACTERS).join("")}…`;
}
