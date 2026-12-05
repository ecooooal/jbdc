import { and, count, eq, isNull } from "drizzle-orm";
import {
  declareLiveRead,
  designs,
  imageNotes,
  images,
  IMAGE_KINDS,
  type Database,
  type ImageKind,
  type LiveReadDeclaration,
} from "@/features/database";
import { recordImageChange, type DesignEvent } from "@/features/history";
import { parseName } from "@/shared/lib/name-rule";
import { IMAGE_NOTE_NAME_POLICY } from "./image-notes";
import type { Image, ImageNote } from "./images";
import type { ImageFile, ImageStore } from "./image-store";

/** The image kinds, for the runtime check a caller outside TypeScript can reach. */
const KINDS: readonly string[] = IMAGE_KINDS;

const EMPTY_ATTACH_MESSAGE = "Choose at least one image.";
const UNKNOWN_KIND_MESSAGE = "An image needs one of the four kinds.";

/** One file to attach, with the kind the owner chose for it. */
export type ImageAttach = {
  /** A file on disk, before it is copied into the catalog's image directory. */
  sourcePath: string;
  kind: ImageKind;
};

/** One attach: the files chosen, each with the kind the owner gave it. */
export type ImageAttachChange = { kind: "attach"; images: readonly ImageAttach[] };

/** One image moved to another kind. */
export type ImageReclassifyChange = { kind: "reclassify"; imageId: string; to: ImageKind };

/** One image removed, and with it the notes it explains. */
export type ImageRemoveChange = { kind: "remove"; imageId: string };

/** One note added to one image. */
export type ImageAddNoteChange = { kind: "add-note"; imageId: string; text: string };

/** One note removed from one image. */
export type ImageRemoveNoteChange = { kind: "remove-note"; noteId: string };

/**
 * One change to a Design's images: attach one or more files, change one image's
 * kind, remove one image, or add or remove one Image note. Attaching several
 * files at once is one action and records one Event; a note write records none,
 * because History records the image's life, not the note's.
 */
export type ImageChange =
  | ImageAttachChange
  | ImageReclassifyChange
  | ImageRemoveChange
  | ImageAddNoteChange
  | ImageRemoveNoteChange;

/**
 * What a structural change stored: the Design's images after it, and the one
 * Event the write path recorded, null when it recorded none.
 */
export type ImageStoredResult = {
  kind: "stored";
  images: Image[];
  event: DesignEvent | null;
};

/**
 * What one attach stored: the Design's images after it, the one Event it
 * recorded (null when it stored nothing), and how many files it skipped because
 * their bytes were already on the Design.
 */
export type ImageAttachStoredResult = ImageStoredResult & {
  /** Files whose bytes a row on this Design already held. */
  skipped: number;
};

/**
 * A structural write the Image store could not complete: there was no store to
 * copy into or to release from, or copying one picked file failed. Attach and
 * remove both need a store — one to copy the files in, one to release the last
 * reference out — so a missing store answers this ending for either, and both
 * leave the catalog exactly as it was. A release the store refuses happens
 * after the row write, so it is the store's failure alone, not this ending.
 */
type ImageStoreFailure = { kind: "store-failed" };

/** What one attach answered: what it stored, the rule that refused it, a store that could not take it, or a missing Design row. */
export type ImageAttachResult =
  | ImageAttachStoredResult
  | { kind: "refused"; field: "images" | "kind"; message: string }
  | { kind: "design-missing" }
  | ImageStoreFailure;

/**
 * What one reclassification answered: the images it stored — never an Event,
 * because the image detail records the visit's net change when it closes — a
 * refused kind, or a row it could not find.
 */
export type ImageReclassifyResult =
  | { kind: "stored"; images: Image[]; event: null }
  | { kind: "refused"; field: "kind"; message: string }
  | { kind: "design-missing" }
  | { kind: "image-missing"; imageId: string };

/** What one removal answered: what it stored, a store that could not take it, or a row it could not find. */
export type ImageRemoveResult =
  | ImageStoredResult
  | { kind: "design-missing" }
  | { kind: "image-missing"; imageId: string }
  | ImageStoreFailure;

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
 * Every answer the write path gives, across all change kinds. The overloads
 * below narrow it to the endings one change can produce, so a caller never
 * inspects an answer its own change cannot reach.
 */
export type ImageWriteResult =
  | ImageAttachResult
  | ImageReclassifyResult
  | ImageRemoveResult
  | ImageAddNoteResult
  | ImageRemoveNoteResult;

/** One Design's images, oldest first, so a stage reads as a chronicle. */
export function listDesignImages(database: Database, designId: string): Image[] {
  return database.db
    .select()
    .from(images)
    .where(eq(images.designId, designId))
    .orderBy(images.createdAt, images.id)
    .all();
}

/**
 * Forgets one Design's part of the catalog: it reads the stored files its
 * Images hold, deletes their rows — the foreign key takes their notes with
 * them — and answers each file once, so a caller that collects the files the
 * catalog holds releases each one once. A caller runs it inside its own
 * transaction, so the files are released only after that transaction
 * commits. The Design row is not Images' to delete; another owner forgets it.
 */
export function forgetDesign(database: Database, designId: string): ImageFile[] {
  const rows = database.db
    .select({ contentHash: images.contentHash, extension: images.extension })
    .from(images)
    .where(eq(images.designId, designId))
    .all();
  const files = new Map<string, ImageFile>();

  for (const row of rows) files.set(`${row.contentHash}.${row.extension}`, row);

  database.db.delete(images).where(eq(images.designId, designId)).run();

  return [...files.values()];
}

/** Whether a live Design row is there to write to. */
function designExists(database: Database, designId: string): boolean {
  return (
    database.db
      .select({ id: designs.id })
      .from(designs)
      .where(and(eq(designs.id, designId), isNull(designs.deletedAt)))
      .get() !== undefined
  );
}

/** One Design's image by id, or null when it is not that Design's. */
function findImage(database: Database, designId: string, imageId: string): Image | null {
  return (
    database.db
      .select()
      .from(images)
      .where(and(eq(images.id, imageId), eq(images.designId, designId)))
      .get() ?? null
  );
}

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
 * How many images, in the whole catalog, still reference one stored file. The
 * store keys a file by its bytes and its extension, so both must match.
 */
function references(database: Database, file: ImageFile): number {
  return (
    database.db
      .select({ count: count() })
      .from(images)
      .where(and(eq(images.contentHash, file.contentHash), eq(images.extension, file.extension)))
      .get()?.count ?? 0
  );
}

/**
 * Deletes a stored file only when no image row, on any Design, still holds it.
 * The row write is the truth: a store that cannot delete the file leaves it
 * behind, which is the store's problem, so no release can make the write fail.
 */
function releaseFileIfUnreferenced(database: Database, store: ImageStore, file: ImageFile): void {
  if (references(database, file) !== 0) return;

  try {
    store.remove(file);
  } catch {
    // An unreleased file leaks; it never turns a stored write into a failure.
  }
}

/**
 * Releases the stored files one forget answered, after the caller's transaction
 * has committed: each file no remaining Image row holds is deleted, so a file
 * another Design references survives. A missing store writes nothing, and a
 * store that refuses a delete leaks the file, so a release never fails the
 * caller's write.
 */
export function releaseImageFiles(
  database: Database,
  store: ImageStore | null,
  files: readonly ImageFile[],
): void {
  if (!store) return;

  for (const file of files) releaseFileIfUnreferenced(database, store, file);
}

/**
 * The one write path for a Design's images. A caller declares one change; this
 * function copies the files it needs into the catalog's image directory, stores
 * the image rows or the note row — skipping an attach's file when its bytes are
 * already on the Design, and storing the first kind a repeated pick gives it —
 * and moves the Design's `updatedAt`. Attach and remove hand History the facts
 * for one `image_change` Event in the same transaction; a reclassification
 * records none, because the image detail records the visit's net change when it
 * closes. The file of an image whose last reference goes is deleted, and a
 * removed image takes its notes with it. It answers once with only the endings
 * the declared change can produce: what it stored, the rule that refused it, the
 * store that could not take a file, or the row it could not find. It never
 * throws for a failed copy, a missing store, or a store that cannot release a
 * file. A note write needs no Image store, because it neither copies nor
 * releases a file.
 */
export function writeImages(
  database: Database,
  store: ImageStore | null,
  designId: string,
  change: ImageAttachChange,
  now?: number,
): Promise<ImageAttachResult>;
export function writeImages(
  database: Database,
  store: ImageStore | null,
  designId: string,
  change: ImageReclassifyChange,
  now?: number,
): Promise<ImageReclassifyResult>;
export function writeImages(
  database: Database,
  store: ImageStore | null,
  designId: string,
  change: ImageRemoveChange,
  now?: number,
): Promise<ImageRemoveResult>;
export function writeImages(
  database: Database,
  store: ImageStore | null,
  designId: string,
  change: ImageAddNoteChange,
  now?: number,
): Promise<ImageAddNoteResult>;
export function writeImages(
  database: Database,
  store: ImageStore | null,
  designId: string,
  change: ImageRemoveNoteChange,
  now?: number,
): Promise<ImageRemoveNoteResult>;
export async function writeImages(
  database: Database,
  store: ImageStore | null,
  designId: string,
  change: ImageChange,
  now: number = Date.now(),
): Promise<ImageWriteResult> {
  // A refusal is decided before anything is copied or written, so a refused
  // write leaves the store and the catalog exactly as they were.
  if (change.kind === "attach") {
    if (change.images.length === 0) {
      return { kind: "refused", field: "images", message: EMPTY_ATTACH_MESSAGE };
    }

    if (change.images.some((attach) => !KINDS.includes(attach.kind))) {
      return { kind: "refused", field: "kind", message: UNKNOWN_KIND_MESSAGE };
    }
  }

  if (change.kind === "reclassify" && !KINDS.includes(change.to)) {
    return { kind: "refused", field: "kind", message: UNKNOWN_KIND_MESSAGE };
  }

  if (change.kind === "attach") {
    // Copy before opening the transaction: a missing source fails here, so no
    // image row can point at a file the store does not have. A missing store
    // answers the same ending as a failed copy, so the caller never has to tell
    // the two apart.
    if (!store) return { kind: "store-failed" };

    const imageStore = store;
    const files: ImageFile[] = [];

    try {
      for (const { sourcePath } of change.images) {
        files.push(await imageStore.copy(sourcePath));
      }
    } catch {
      // A later copy failed after earlier ones landed. Release what this
      // attempt stored, keeping any file another image still references, so a
      // failed write leaves the store as it found it, and answer the failure as
      // one ending instead of a throw.
      for (const file of files) releaseFileIfUnreferenced(database, imageStore, file);

      return { kind: "store-failed" };
    }

    return database.transaction((tx) => {
      if (!designExists(tx, designId)) {
        // Nothing was written, so release whatever was just copied. A hash
        // another Design already uses stays.
        for (const file of files) releaseFileIfUnreferenced(tx, imageStore, file);

        return { kind: "design-missing" };
      }

      // A file's identity is the SHA-256 of its bytes: the extension is how the
      // store reads it, never how the Design tells two files apart. The rows
      // already on this Design seed the set, so a file anywhere in the journey
      // is a duplicate and reclassifying the Image is the fix; each stored hash
      // joins it, so repeated bytes inside one pick keep one row and the first
      // pick's kind.
      const seen = new Set(
        tx.db
          .select({ contentHash: images.contentHash })
          .from(images)
          .where(eq(images.designId, designId))
          .all()
          .map((row) => row.contentHash),
      );
      const stored: Image[] = [];
      const skippedFiles: ImageFile[] = [];

      change.images.forEach((attach, index) => {
        const file = files[index];

        if (seen.has(file.contentHash)) {
          skippedFiles.push(file);

          return;
        }

        seen.add(file.contentHash);

        const image: Image = {
          id: tx.newId(),
          designId,
          contentHash: file.contentHash,
          extension: file.extension,
          kind: attach.kind,
          createdAt: now,
        };

        tx.db.insert(images).values(image).run();
        stored.push(image);
      });

      // A skipped file may have landed as a sibling extension's copy; release
      // it when no row references that key. The duplicate's own file is still
      // referenced, so this leaves it in place.
      for (const file of skippedFiles) releaseFileIfUnreferenced(tx, imageStore, file);

      if (stored.length === 0) {
        // Every file was already there: the Design and its history are exactly
        // as they were, and only the skipped count is news.
        return {
          kind: "stored",
          images: listDesignImages(tx, designId),
          event: null,
          skipped: skippedFiles.length,
        };
      }

      tx.db.update(designs).set({ updatedAt: now }).where(eq(designs.id, designId)).run();

      const event = recordImageChange(tx, {
        id: tx.newId(),
        designId,
        changes: { attached: stored },
        createdAt: now,
      });

      return {
        kind: "stored",
        images: listDesignImages(tx, designId),
        event,
        skipped: skippedFiles.length,
      };
    });
  }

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
      tx.db.update(designs).set({ updatedAt: now }).where(eq(designs.id, designId)).run();

      return { kind: "image-note-stored", note };
    });
  }

  if (change.kind === "remove-note") {
    return database.transaction((tx) => {
      if (!designExists(tx, designId)) return { kind: "design-missing" };

      const note = findNote(tx, designId, change.noteId);

      if (!note) return { kind: "image-note-missing", noteId: change.noteId };

      tx.db.delete(imageNotes).where(eq(imageNotes.id, note.id)).run();
      tx.db.update(designs).set({ updatedAt: now }).where(eq(designs.id, designId)).run();

      return { kind: "image-note-removed", note };
    });
  }

  return database.transaction((tx) => {
    if (!designExists(tx, designId)) return { kind: "design-missing" };

    const image = findImage(tx, designId, change.imageId);

    if (!image) return { kind: "image-missing", imageId: change.imageId };

    if (change.kind === "reclassify") {
      // The same kind again is not a structural change: no row and no moved
      // `updatedAt`. A reclassification records no Event here either: the image
      // detail keeps the kind it opened on and records the visit's net change
      // when it closes, at the close's time (#119).
      if (image.kind === change.to) {
        return { kind: "stored", images: listDesignImages(tx, designId), event: null };
      }

      tx.db.update(images).set({ kind: change.to }).where(eq(images.id, image.id)).run();
      tx.db.update(designs).set({ updatedAt: now }).where(eq(designs.id, designId)).run();

      return { kind: "stored", images: listDesignImages(tx, designId), event: null };
    }

    // A reclassification touches no stored file; only a removal releases one.
    // Without a store, the file could not be released, so the write answers
    // that one ending and leaves the catalog as it found it.
    if (!store) return { kind: "store-failed" };

    const imageStore = store;

    // The image's notes go with it: the foreign key cascades inside this same
    // delete, silently, so no note outlives the picture it explains.
    tx.db.delete(images).where(eq(images.id, image.id)).run();
    tx.db.update(designs).set({ updatedAt: now }).where(eq(designs.id, designId)).run();

    const event = recordImageChange(tx, {
      id: tx.newId(),
      designId,
      changes: { removed: [image] },
      createdAt: now,
    });

    releaseFileIfUnreferenced(tx, imageStore, {
      contentHash: image.contentHash,
      extension: image.extension,
    });

    return { kind: "stored", images: listDesignImages(tx, designId), event };
  });
}

/**
 * Records the net reclassification one closed image detail leaves: one
 * `image_change` Event whose diff names the Image it opened on and the Image it
 * closed on. The close's time becomes the Event's `createdAt`, so History orders
 * it where the owner left; the write path already moved the Design's
 * `updatedAt` on each pill press, so this recorder moves nothing else. The row
 * is the truth: an Image removed before its close records nothing, and a close
 * that ends on the opening kind is no change at all.
 */
export function recordImageReclassification(
  database: Database,
  designId: string,
  { before, after }: { before: Image; after: Image },
  now: number = Date.now(),
): DesignEvent | null {
  if (before.id !== after.id || before.kind === after.kind) return null;

  if (!findImage(database, designId, before.id)) return null;

  return recordImageChange(database, {
    id: database.newId(),
    designId,
    changes: { reclassified: [{ from: before, to: after }] },
    createdAt: now,
  });
}

/** The one row shape the Design images read produces, before status. */
export type DesignImagesRows = {
  images: Image[];
  imageNotes: ImageNote[];
};

/**
 * One Design's images and their notes as a live read. The gallery, its notes,
 * and the journey rail derive from it, so an attach, remove, reclassify, or
 * note write re-runs the screen without a manual refresh; the tables it watches
 * are declared beside the query (ADR-0005).
 */
export function designImagesRead(designId: string): LiveReadDeclaration<DesignImagesRows> {
  return declareLiveRead<DesignImagesRows>({
    tables: [images, imageNotes],
    read: (database) => ({
      images: listDesignImages(database, designId),
      imageNotes: listDesignImageNotes(database, designId),
    }),
    empty: { images: [], imageNotes: [] },
  });
}
