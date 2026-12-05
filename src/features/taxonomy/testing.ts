import { createCategory, createCollection, type Category, type Collection } from "./lib/records";

/**
 * Test-only entry to the Taxonomy record module. Seeds one Category through
 * the real create and hands back the row; a refusal throws the write's own
 * sentence, so a bad seed fails its test instead of hiding in setup.
 */
export function createStoredCategory(...args: Parameters<typeof createCategory>): Category {
  const result = createCategory(...args);

  if (result.kind !== "stored") throw new Error(result.message);

  return result.category;
}

/**
 * Test-only entry to the Taxonomy record module. Seeds one Collection through
 * the real create and hands back the row; a refusal throws the write's own
 * sentence, so a bad seed fails its test instead of hiding in setup.
 */
export function createStoredCollection(...args: Parameters<typeof createCollection>): Collection {
  const result = createCollection(...args);

  if (result.kind !== "stored") throw new Error(result.message);

  return result.collection;
}
