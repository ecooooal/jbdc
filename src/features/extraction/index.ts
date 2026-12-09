/**
 * Extraction — the driver-free half below the frozen Transcript seam. It owns
 * the FieldDef, Candidates, and ExtractError contracts, the domain normalizer,
 * and the deterministic rules pass. It knows nothing of the Design form: the
 * pipeline assembles the field list and is the only code that imports both this
 * package and speech. llama.rn enters at this package's expo seam.
 */
export type { Candidates, ExtractError, FieldDef } from "./lib/contracts";
export { runDeterministicPass } from "./lib/deterministic-pass";
export { normalizeCandidates } from "./lib/normalizer";
