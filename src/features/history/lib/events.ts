import { desc, eq, sql } from "drizzle-orm";
import type {
  Database,
  DesignEventKind,
  ImageKind,
  LiveReadDeclaration,
} from "@/features/database";
import {
  categories,
  collections,
  declareLiveRead,
  designEvents,
  images,
} from "@/features/database";
import { appendDesignEvent } from "@/features/database/events";
import { readTaxonomyNames, type TaxonomyNames } from "@/features/taxonomy";
import {
  designChange,
  type DesignChange,
  type DesignEditableField,
  type DesignFieldChange,
  type DesignFields,
  type MaterialUse,
  type MaterialUsesPair,
  type StatusMove,
} from "@/features/designs";
import type { HistoryLine } from "./lines";

/** One Material use a visit added, removed, or corrected, as History reads it back. */
export type RecordedMaterialUse = Omit<MaterialUse, "designId" | "createdAt">;

/** A corrected Material use: what it was before the visit and what it became. */
export type MaterialUseCorrection = {
  from: RecordedMaterialUse;
  to: RecordedMaterialUse;
};

/** What one visit did to a Design's Material uses. */
export type MaterialUsesDiff = {
  added?: RecordedMaterialUse[];
  removed?: RecordedMaterialUse[];
  changed?: MaterialUseCorrection[];
};

/** One image as History records it: its identity, its kind, and its stored file. */
export type RecordedImage = {
  id: string;
  kind: ImageKind;
  contentHash: string;
  extension: string;
};

/** One Image row as the images module stores it, before History projects it. */
type ImageRow = typeof images.$inferSelect;

/**
 * What one structural image action did, as the images module reports it: whole
 * Image rows. History decides which of their fields it keeps.
 */
export type ImageChangeRows = {
  attached?: ImageRow[];
  removed?: ImageRow[];
  reclassified?: { from: ImageRow; to: ImageRow }[];
};

/** A reclassified image: the kind it had and the kind it became. */
export type ImageReclassification = {
  from: RecordedImage;
  to: RecordedImage;
};

/**
 * What one structural image action did: the images it attached, the image it
 * removed, or the image it reclassified. One action writes one Event, so a
 * multi-attach carries several `attached` entries in one diff.
 */
export type ImageChangeDiff = {
  attached?: RecordedImage[];
  removed?: RecordedImage[];
  reclassified?: ImageReclassification[];
};

/** One line History prints for a Material use, keyed for rendering. */
export type MaterialUseLine = HistoryLine;

/**
 * What one visit changed: the fields whose values differ, each with
 * its old and new value, plus the Material uses it added, removed, or
 * corrected. The uses are a key of their own rather than a field, because they
 * live in their own table; an Event written before that key existed simply has
 * no `materials`. `images` rides in the same diff shape but is written by the
 * images module's own immediate Event, never by a visit.
 */
export type DesignEditDiff = Partial<Record<DesignEditableField, DesignFieldChange>> & {
  /** The move a `status_change`, or a rejection's `decision`, records. */
  status?: StatusMove;
  materials?: MaterialUsesDiff;
  images?: ImageChangeDiff;
};

/** A visit's changes, as the Edit screen hands them to History at close. */
export type Visit = {
  before: DesignFields;
  after: DesignFields;
  /**
   * The uses before and after the visit. The Edit screen always sends the pair,
   * changed or not, so emptiness is decided here; a caller that does not track
   * uses may omit it.
   */
  materialUses?: MaterialUsesPair;
};

/** One append-only entry in a Design's History, with its diff parsed. */
export type DesignEvent = {
  id: string;
  designId: string;
  kind: DesignEventKind;
  reason: string | null;
  potentialImprovements: string | null;
  diff: DesignEditDiff | null;
  createdAt: number;
};

/** A stored Event row, before its JSON diff is parsed. */
type DesignEventRow = Omit<DesignEvent, "diff"> & {
  diff: string | null;
};

/**
 * A stored use, without what History never stores. The comparison answers
 * whole uses; the stored diff keeps only these fields.
 */
function materialUseChangeOf(materialUse: MaterialUse): RecordedMaterialUse {
  return {
    id: materialUse.id,
    materialId: materialUse.materialId,
    materialName: materialUse.materialName,
    colour: materialUse.colour,
    role: materialUse.role,
  };
}

/** The uses a design change reported, as the stored `materials` key reads them. */
function recordedMaterialChanges(
  materials: NonNullable<DesignChange["materials"]>,
): MaterialUsesDiff {
  return {
    ...(materials.added && { added: materials.added.map(materialUseChangeOf) }),
    ...(materials.removed && { removed: materials.removed.map(materialUseChangeOf) }),
    ...(materials.changed && {
      changed: materials.changed.map(({ from, to }) => ({
        from: materialUseChangeOf(from),
        to: materialUseChangeOf(to),
      })),
    }),
  };
}

/** One Material use written the way History reads it: name, colour, role. */
function materialUseWords(materialUse: RecordedMaterialUse): string {
  return `${materialUse.materialName} (${materialUse.colour}, ${materialUse.role})`;
}

/**
 * Every Material use line one Event holds, in added, removed, and corrected
 * order. The wording lives here, beside the diff it reads, so the screen only
 * decides where a line sits.
 */
export function materialUseLines(materials: MaterialUsesDiff | undefined): MaterialUseLine[] {
  if (!materials) return [];

  return [
    ...(materials.added ?? []).map((materialUse) => ({
      key: `added:${materialUse.id}`,
      text: `${materialUseWords(materialUse)} added`,
    })),
    ...(materials.removed ?? []).map((materialUse) => ({
      key: `removed:${materialUse.id}`,
      text: `${materialUseWords(materialUse)} removed`,
    })),
    ...(materials.changed ?? []).map(({ from, to }) => ({
      key: `changed:${from.id}`,
      text: `${materialUseWords(from)} changed to ${materialUseWords(to)}`,
    })),
  ];
}

/** A diff row as stored, including the key rows written before #29 carry. */
type StoredDesignEditDiff = DesignEditDiff & {
  materialUses?: { added: RecordedMaterialUse[] };
};

function parseDiff(raw: string | null): DesignEditDiff | null {
  if (raw === null) return null;

  const { materialUses, ...stored } = JSON.parse(raw) as StoredDesignEditDiff;

  // Rows written before `materials` existed keep rendering as they did: their
  // added uses are read under the one key the rest of History now speaks.
  if (!materialUses || stored.materials) return stored;

  return { ...stored, materials: { added: materialUses.added } };
}

export function toDesignEvent(row: DesignEventRow): DesignEvent {
  return { ...row, diff: parseDiff(row.diff) };
}

const eventColumns = {
  id: designEvents.id,
  designId: designEvents.designId,
  kind: designEvents.kind,
  reason: designEvents.reason,
  potentialImprovements: designEvents.potentialImprovements,
  diff: designEvents.diff,
  createdAt: designEvents.createdAt,
};

/**
 * The History read for one Design, newest first. Equal timestamps fall back to
 * insertion order, so two events written in the same millisecond still read in
 * the order they happened.
 */
function designEventsQuery(database: Database, designId: string) {
  return database.db
    .select(eventColumns)
    .from(designEvents)
    .where(eq(designEvents.designId, designId))
    .orderBy(desc(designEvents.createdAt), desc(sql`design_events.rowid`));
}

/** The one row shape History's live read produces, before the hook adds status. */
export type DesignHistoryRows = {
  events: DesignEvent[];
  /** Every Category and Collection name, deleted entries included (#7). */
  taxonomy: TaxonomyNames;
};

/**
 * History's one read: Events, Categories and Collections together, with all
 * three tables declared beside the query (ADR-0005). A rename or an edit
 * refreshes both parts together; the name read keeps deleted entries so an
 * Event does not relabel them as unknown.
 */
export function designHistoryRead(designId: string): LiveReadDeclaration<DesignHistoryRows> {
  return declareLiveRead<DesignHistoryRows>({
    tables: [designEvents, categories, collections],
    read: (database) => ({
      events: designEventsQuery(database, designId).all().map(toDesignEvent),
      taxonomy: readTaxonomyNames(database),
    }),
    empty: {
      events: [],
      taxonomy: { categories: new Map(), collections: new Map() },
    },
  });
}

/** The pair a visit that does not track uses hands the comparison. */
const EMPTY_USES: MaterialUsesPair = { before: [], after: [] };

/**
 * Records one visit: asks the Design's one comparison what changed, then
 * appends a single Event when anything did. A visit that changed nothing writes
 * nothing and returns null. Written once, never updated: a later visit appends
 * another Event.
 */
export function recordEdit(
  database: Database,
  designId: string,
  visit: Visit,
  now: number = Date.now(),
): DesignEvent | null {
  const change = designChange(visit.before, visit.after, visit.materialUses ?? EMPTY_USES);

  if (!change) return null;

  const diff: DesignEditDiff = { ...change.fields };

  if (change.materials) diff.materials = recordedMaterialChanges(change.materials);

  const event: DesignEvent = {
    id: database.newId(),
    designId,
    kind: "edit",
    reason: null,
    potentialImprovements: null,
    diff,
    createdAt: now,
  };

  appendDesignEvent(database, event);

  return event;
}

/** The empty answer an image change gives: nothing was attached, removed, or reclassified. */
function isEmptyImageChange(changes: ImageChangeRows): boolean {
  return (
    (changes.attached?.length ?? 0) === 0 &&
    (changes.removed?.length ?? 0) === 0 &&
    (changes.reclassified?.length ?? 0) === 0
  );
}

/** The part of one Image row History keeps. */
function recordedImage(image: ImageRow): RecordedImage {
  return {
    id: image.id,
    kind: image.kind,
    contentHash: image.contentHash,
    extension: image.extension,
  };
}

/** The diff History stores for the whole rows one action touched. */
function recordedImageChanges(changes: ImageChangeRows): ImageChangeDiff {
  return {
    ...(changes.attached && { attached: changes.attached.map(recordedImage) }),
    ...(changes.removed && { removed: changes.removed.map(recordedImage) }),
    ...(changes.reclassified && {
      reclassified: changes.reclassified.map(({ from, to }) => ({
        from: recordedImage(from),
        to: recordedImage(to),
      })),
    }),
  };
}

/**
 * Records one structural image action — an attach, a remove, or a
 * reclassification — as a single `image_change` Event. The images module hands
 * the whole Image rows the action touched and the identity it took from the
 * Database port; History projects its own record of each, so a field it keeps
 * changes only here. This writer owns the kind and the diff's projection, and
 * nothing else appends an image Event; the database's append owns the row and
 * its JSON encoding. It writes through the port so the images module can pass
 * its transaction's port, keeping the Event beside the rows it describes. An
 * empty change writes nothing and returns null.
 */
export function recordImageChange(
  database: Database,
  {
    id,
    designId,
    changes,
    createdAt,
  }: { id: string; designId: string; changes: ImageChangeRows; createdAt: number },
): DesignEvent | null {
  if (isEmptyImageChange(changes)) return null;

  const event: DesignEvent = {
    id,
    designId,
    kind: "image_change",
    reason: null,
    potentialImprovements: null,
    diff: { images: recordedImageChanges(changes) },
    createdAt,
  };

  appendDesignEvent(database, event);

  return event;
}

/** All Events kept for one Design, newest first, with each diff parsed. */
export function listDesignEvents(database: Database, designId: string): DesignEvent[] {
  return designEventsQuery(database, designId)
    .all()
    .map((row) => toDesignEvent(row));
}

/**
 * Forgets one Design's part of the catalog: every Event History recorded for
 * it. A caller runs it inside its own transaction; an id History holds no
 * Events for is forgotten already, so it deletes nothing and never refuses.
 */
export function forgetDesign(database: Database, designId: string): void {
  database.db.delete(designEvents).where(eq(designEvents.designId, designId)).run();
}
