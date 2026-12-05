import { and, eq } from "drizzle-orm";
import { imageNotes, images, type Database } from "@/features/database";
import { parseName } from "@/shared/lib/name-rule";
import { IMAGE_NOTE_NAME_POLICY } from "./image-notes";
import type { ImageNote } from "./images";
import { designExists, findImage, touchDesign } from "./rows";

/**
 * The Image note records: the one place a Design's notes are read and written.
 * A note is reached only through the Image it explains, so every read joins the
 * image table and filters on the Design, and a note from another Design is never
 * found. The write takes no Image store, because a note neither copies nor
 * releases a file.
 */

/** One note added to one image. */
export type ImageAddNoteChange = { kind: "add-note"; imageId: string; text: string };

/** One note removed from one image. */
export type ImageRemoveNoteChange = { kind: "remove-note"; noteId: string };

/** One change to a Design's notes: add one, or remove one. */
export type ImageNoteChange = ImageAddNoteChange | ImageRemoveNoteChange;

/** What one add-note answered: the note it stored, the rule that refused it, or a row it could not find. */
export type ImageAddNoteResult =
  | { kind: "image-note-stored"; note: ImageNote }
  | { kind: "refused"; field: "image-note"; message: string }
  | { kind: "design-missing" }
  | { kind: "image-missing"; imageId: string };

/** What one remove-note answered: the note it removed, or a row it could not find. */
export type ImageRemoveNoteResult =
  | { kind: "image-note-removed"; note: ImageNote }
  | { kind: "design-missing" }
  | { kind: "image-note-missing"; noteId: string };

/**
 * Every answer the note write gives, across both change kinds. The overloads
 * below narrow it to the endings one change can produce, so a caller never
 * inspects an answer its own change cannot reach.
 */
export type ImageNoteWriteResult = ImageAddNoteResult | ImageRemoveNoteResult;

/** The note columns, selected explicitly so a joined read answers an ImageNote. */
const NOTE_COLUMNS = {
  id: imageNotes.id,
  imageId: imageNotes.imageId,
  text: imageNotes.text,
  createdAt: imageNotes.createdAt,
};

/** Every note on one Design's images, oldest first, so a list reads as it was written. */
export function listDesignImageNotes(database: Database, designId: string): ImageNote[] {
  return database.db
    .select(NOTE_COLUMNS)
    .from(imageNotes)
    .innerJoin(images, eq(images.id, imageNotes.imageId))
    .where(eq(images.designId, designId))
    .orderBy(imageNotes.createdAt, imageNotes.id)
    .all();
}

/**
 * One note by id, or null when it does not belong to an image of this Design —
 * a note is reached only through the image it explains.
 */
function findNote(database: Database, designId: string, noteId: string): ImageNote | null {
  return (
    database.db
      .select(NOTE_COLUMNS)
      .from(imageNotes)
      .innerJoin(images, eq(images.id, imageNotes.imageId))
      .where(and(eq(imageNotes.id, noteId), eq(images.designId, designId)))
      .get() ?? null
  );
}

/**
 * The write for a Design's Image notes: add one, or remove one. It takes no
 * Image store, because a note neither copies nor releases a file. A note's text
 * is judged before the transaction opens, so a blank or over-long note is
 * refused with nothing written. The note row and the Design's moved `updatedAt`
 * land in one transaction; no Event is recorded, because History records the
 * image's life, not the note's. It answers once with only the endings the
 * declared change can produce: the note it stored or removed, the rule that
 * refused it, or the row it could not find.
 */
export function writeImageNotes(
  database: Database,
  designId: string,
  change: ImageAddNoteChange,
  now?: number,
): Promise<ImageAddNoteResult>;
export function writeImageNotes(
  database: Database,
  designId: string,
  change: ImageRemoveNoteChange,
  now?: number,
): Promise<ImageRemoveNoteResult>;
export async function writeImageNotes(
  database: Database,
  designId: string,
  change: ImageNoteChange,
  now: number = Date.now(),
): Promise<ImageNoteWriteResult> {
  if (change.kind === "add-note") {
    const parsed = parseName(change.text, IMAGE_NOTE_NAME_POLICY);

    if (parsed.kind === "refused") {
      return { kind: "refused", field: "image-note", message: parsed.message };
    }

    return database.transaction((tx) => {
      if (!designExists(tx, designId)) return { kind: "design-missing" };

      const image = findImage(tx, designId, change.imageId);

      if (!image) return { kind: "image-missing", imageId: change.imageId };

      const note: ImageNote = {
        id: tx.newId(),
        imageId: image.id,
        text: parsed.name,
        createdAt: now,
      };

      tx.db.insert(imageNotes).values(note).run();
      // A note is a change to the Design it explains, so the Design moves with
      // it and the Library re-sorts; no Event is recorded, because History
      // records the image's life, not the note's.
      touchDesign(tx, designId, now);

      return { kind: "image-note-stored", note };
    });
  }

  return database.transaction((tx) => {
    if (!designExists(tx, designId)) return { kind: "design-missing" };

    const note = findNote(tx, designId, change.noteId);

    if (!note) return { kind: "image-note-missing", noteId: change.noteId };

    tx.db.delete(imageNotes).where(eq(imageNotes.id, note.id)).run();
    touchDesign(tx, designId, now);

    return { kind: "image-note-removed", note };
  });
}
