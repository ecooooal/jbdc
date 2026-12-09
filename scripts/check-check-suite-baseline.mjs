/**
 * Check scripts that predate the check-suite rule.
 *
 * `CODING_STANDARDS.md`: a check script ships with a suite that drives it as a
 * command over a fixture. The list only shrinks, by deleting a name as its
 * suite lands.
 */
export const baseline = [
  "check-architecture-map",
  "check-entry-exports",
  "check-feature-boundaries",
  "check-frontend-state",
  "check-press-beat",
  "check-retired-terms",
  "check-staged-scope",
  "check-test-size",
];
