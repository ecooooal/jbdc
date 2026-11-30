/**
 * Images — the visual record attached to a Design. It owns the four kinds, the
 * derived Cover, the journey the stages read in, the image store port, the one
 * image write path, the reads the Library and Detail consume, and the forget of
 * one Design's Images together with the stored files they held.
 */
export { coverOf } from "./lib/images";
export type { Image } from "./lib/images";
export { forgetDesign, releaseIfUnreferenced, writeImages } from "./lib/records";
export type { ImageFile, ImageStore } from "./lib/image-store";
