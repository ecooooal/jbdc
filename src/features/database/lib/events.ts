import type { DesignEventKind } from "../schema";
import { designEvents } from "../schema";
import type { Database } from "./port";

/** One Event's data, as a writer hands it to the append. */
export type DesignEventInput = {
  /** Made by the caller through the port's `newId()`, never here. */
  id: string;
  designId: string;
  kind: DesignEventKind;
  /** A Decision's why; an absent field stores SQL NULL. */
  reason?: string | null;
  potentialImprovements?: string | null;
  /** What the Event changed, or null. A non-null diff is stored as JSON text. */
  diff?: object | null;
  createdAt: number;
};

/**
 * The one insert into the Event table, beside the table it writes. It runs on
 * the caller's port, so each writer keeps its own transaction and the Event
 * lands beside the rows it describes. It owns the row's columns, the null
 * defaults, and the diff's JSON encoding, and it reads no vocabulary inside the
 * diff: each writer keeps its own emptiness rule and its own projection into
 * the stored diff. A new kind or column is one edit here.
 */
export function appendDesignEvent(database: Database, event: DesignEventInput): void {
  database.db
    .insert(designEvents)
    .values({
      id: event.id,
      designId: event.designId,
      kind: event.kind,
      reason: event.reason ?? null,
      potentialImprovements: event.potentialImprovements ?? null,
      diff: event.diff === undefined || event.diff === null ? null : JSON.stringify(event.diff),
      createdAt: event.createdAt,
    })
    .run();
}
