/**
 * Database — the port every feature module depends on.
 *
 * This entry is driver-free on purpose: feature modules import the port type
 * and the schema here and never see expo-sqlite or better-sqlite3. The adapters
 * live in `./lib/expo-database` (the app) and `./testing` (Jest), and only they
 * return a connection that can close.
 */
export type { Database } from "./lib/port";
export { declareLiveRead } from "./lib/live-read";
export type { LiveReadDeclaration, LiveReadTable } from "./lib/live-read";
export {
  categories,
  collections,
  designEvents,
  designMaterials,
  designs,
  imageNotes,
  images,
  materials,
  settings,
  DESIGN_EVENT_KINDS,
  DESIGN_STATUSES,
  IMAGE_KINDS,
  MATERIAL_USE_ROLES,
} from "./schema";
export type { DesignEventKind, DesignStatus, ImageKind, MaterialUseRole } from "./schema";
