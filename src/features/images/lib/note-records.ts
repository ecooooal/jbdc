import { and, eq } from "drizzle-orm";
import { imageNotes, images, type Database } from "@/features/database";
import type { ImageNote } from "./images";

/**
 * The Image note records: the one place a Design's notes are read, and later
 * the one write that adds and removes them. A note is reached only through the
 * Image it explains, so every read joins the image table and filters on the
 * Design, and a note from another Design is never found.
 */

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
export function findNote(database: Database, designId: string, noteId: string): ImageNote | null {
  return (
    database.db
      .select(NOTE_COLUMNS)
      .from(imageNotes)
      .innerJoin(images, eq(images.id, imageNotes.imageId))
      .where(and(eq(imageNotes.id, noteId), eq(images.designId, designId)))
      .get() ?? null
  );
}
