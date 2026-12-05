import type { NamePolicy } from "@/shared/lib/name-rule";
import type { ImageNote } from "./images";

/**
 * The quiet cap on one Image note. The composer stops typing at it, and the
 * write path still refuses what is over, so nothing over the cap is ever stored
 * and nothing interrupts her to say so.
 */
export const IMAGE_NOTE_MAX_LENGTH = 280;

/**
 * The Image note's policy: the shared rule's cap and a note as its noun. A note
 * is not a name, so both refusal sentences are the note's own: a blank note
 * asks for words, and the too-long sentence drops the word "name". A refused
 * note stays quiet on screen: the composer keeps what was typed and adds
 * nothing.
 */
export const IMAGE_NOTE_NAME_POLICY: NamePolicy = {
  cap: IMAGE_NOTE_MAX_LENGTH,
  noun: "note",
  emptyMessage: "A note needs words.",
  tooLongMessage: `A note can be at most ${IMAGE_NOTE_MAX_LENGTH} characters.`,
};

/**
 * One image's notes, in the order the read returned them: oldest first, so the
 * list reads as commentary on the picture rather than a feed. A surface with no
 * image selected has no notes.
 */
export function imageNotesOf(notes: readonly ImageNote[], imageId: string | null): ImageNote[] {
  if (!imageId) return [];

  return notes.filter((note) => note.imageId === imageId);
}
