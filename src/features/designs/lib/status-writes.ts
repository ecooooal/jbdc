import { eq } from "drizzle-orm";
import type { Database, DesignStatus } from "@/features/database";
import { designs } from "@/features/database";
import { appendDesignEvent } from "@/features/database/events";
import { normalizeOptionalText } from "./optional-text";
import { designFrom, type Design } from "./records";

/** The why a rejection or a later decision records. Blank text is stored as null. */
export type DecisionFields = {
  reason: string | null;
  potentialImprovements: string | null;
};

/**
 * What the owner chose for a Design's Status. A rejection carries its why and
 * nothing else can: the type forbids a Status move with a reason, and a
 * rejection without its two fields.
 */
export type StatusChange =
  ({ status: "rejected" } & DecisionFields) | { status: Exclude<DesignStatus, "rejected"> };

/**
 * What one Status or later-decision write produced: the row as it now stands,
 * whether or not anything changed, or nothing because the Design row is no
 * longer in the catalog.
 */
export type StatusWriteResult = { kind: "stored"; design: Design } | { kind: "design-missing" };

/** One Status move, as an Event's diff stores it for History. */
export type StatusMove = {
  from: DesignStatus;
  to: DesignStatus;
};

/**
 * Moves a Design's Status in any direction and records what the move did.
 * Entering Rejected writes one `decision` Event carrying the move and the why;
 * every other move writes one `status_change` with no reason. A move to the
 * Status the Design already has writes nothing. The row, its moved
 * `updatedAt`, and the Event land in one transaction; a missing Design answers
 * `design-missing` and writes nothing.
 */
export function changeStatus(
  database: Database,
  designId: string,
  change: StatusChange,
  now: number = Date.now(),
): StatusWriteResult {
  return database.transaction((tx) => {
    const current = designFrom(tx, designId);

    if (!current) return { kind: "design-missing" };
    if (current.status === change.status) return { kind: "stored", design: current };

    const rejection = change.status === "rejected" ? change : null;
    const move: StatusMove = { from: current.status, to: change.status };

    tx.update(designs)
      .set({ status: change.status, updatedAt: now })
      .where(eq(designs.id, designId))
      .run();
    appendDesignEvent(tx, {
      id: database.newId(),
      designId,
      kind: rejection ? "decision" : "status_change",
      reason: rejection ? normalizeOptionalText(rejection.reason) : null,
      potentialImprovements: rejection
        ? normalizeOptionalText(rejection.potentialImprovements)
        : null,
      diff: { status: move },
      createdAt: now,
    });

    return { kind: "stored", design: { ...current, status: change.status, updatedAt: now } };
  });
}

/**
 * Records a later Decision: the why added to, or corrected after, a Design's
 * rejection. It writes one `decision` Event with no Status diff and moves the
 * Design's `updatedAt` in the same transaction, so the earlier Event stays
 * exactly as written. Both fields blank writes nothing; a missing Design
 * answers `design-missing` and writes nothing.
 */
export function recordDecision(
  database: Database,
  designId: string,
  decision: DecisionFields,
  now: number = Date.now(),
): StatusWriteResult {
  const reason = normalizeOptionalText(decision.reason);
  const potentialImprovements = normalizeOptionalText(decision.potentialImprovements);

  return database.transaction((tx) => {
    const current = designFrom(tx, designId);

    if (!current) return { kind: "design-missing" };
    if (reason === null && potentialImprovements === null) {
      return { kind: "stored", design: current };
    }

    tx.update(designs).set({ updatedAt: now }).where(eq(designs.id, designId)).run();
    appendDesignEvent(tx, {
      id: database.newId(),
      designId,
      kind: "decision",
      reason,
      potentialImprovements,
      createdAt: now,
    });

    return { kind: "stored", design: { ...current, updatedAt: now } };
  });
}
