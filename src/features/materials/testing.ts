import { createMaterial, type Material } from "./lib/records";

/**
 * Test-only entry to the Materials record module. Seeds one Material through
 * the real create and hands back the row; a refusal throws the write's own
 * sentence, so a bad seed fails its test instead of hiding in setup.
 */
export function createStoredMaterial(...args: Parameters<typeof createMaterial>): Material {
  const result = createMaterial(...args);

  if (result.kind !== "stored") throw new Error(result.message);

  return result.material;
}
