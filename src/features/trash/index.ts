/**
 * Trash — Designs the Owner removed but has not purged. This package owns the
 * write that moves a Design there, its read, and the screen that restores one
 * or deletes it for good. Removing and restoring write no Event; the Design
 * keeps its History, its Images, and its Material uses until a purge destroys
 * them. A purge deletes nothing itself: it composes each owner's forget in one
 * transaction and releases the stored files after it commits.
 */
export { trashDesign } from "./lib/records";
