import { createDesign, type Design } from "./lib/records";

/**
 * Test-only entry to the Designs record module. Seeds one Design through the
 * real create and hands back the row; a refusal throws the write's own
 * sentence, so a bad seed fails its test instead of hiding in setup.
 */
export function createStoredDesign(...args: Parameters<typeof createDesign>): Design {
  const result = createDesign(...args);

  if (result.kind !== "stored") throw new Error(result.message);

  return result.design;
}
