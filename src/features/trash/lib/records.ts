import { eq } from "drizzle-orm";
import { designs, type Database } from "@/features/database";
import { getDesign, type Design } from "@/features/designs";

/**
 * Moves one Design to Trash: it sets the row's deleted time and nothing else.
 * The Design keeps its History, its Images, and its Material uses, writes no
 * Event, and leaves `updatedAt` where it was, so removing one costs the Owner
 * nothing to undo. A row that is unknown or already in Trash is gone as far as
 * this write is concerned, so it answers null.
 */
export function trashDesign(
  database: Database,
  designId: string,
  now: number = Date.now(),
): Design | null {
  const design = getDesign(database, designId);

  if (!design) return null;

  database.db.update(designs).set({ deletedAt: now }).where(eq(designs.id, designId)).run();

  return { ...design, deletedAt: now };
}
