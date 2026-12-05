import { and, eq, isNull } from "drizzle-orm";
import { designs, images, type Database } from "@/features/database";
import type { Image } from "./images";

/**
 * The rows every image write resolves before it touches anything: whether a
 * live Design is there to write to, one of that Design's Images, and the one
 * column a write moves on the Design. The image records and the note records
 * both import these, so neither has to import the other.
 */

/** Whether a live Design row is there to write to. */
export function designExists(database: Database, designId: string): boolean {
  return (
    database.db
      .select({ id: designs.id })
      .from(designs)
      .where(and(eq(designs.id, designId), isNull(designs.deletedAt)))
      .get() !== undefined
  );
}

/** One Design's image by id, or null when it is not that Design's. */
export function findImage(database: Database, designId: string, imageId: string): Image | null {
  return (
    database.db
      .select()
      .from(images)
      .where(and(eq(images.id, imageId), eq(images.designId, designId)))
      .get() ?? null
  );
}

/**
 * Moves the Design's `updatedAt` to the write's time, so the Library re-sorts
 * it as the change lands. Every image and note write that changes a Design
 * touches it through this call; no other images code sets the column.
 */
export function touchDesign(database: Database, designId: string, now: number): void {
  database.db.update(designs).set({ updatedAt: now }).where(eq(designs.id, designId)).run();
}
