/**
 * Trash — Designs the Owner removed but has not purged. This package owns the
 * one write that moves a Design there; the Design keeps its History, its
 * Images, and its Material uses, and the write records no Event. The screen
 * that lists, restores, and purges removed Designs is its own ticket.
 */
export { trashDesign } from "./lib/records";
