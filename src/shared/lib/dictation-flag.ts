/**
 * The one build-time flag for Dictation. `EXPO_PUBLIC_DICTATION=1` turns the
 * whole surface on — the Edit control, the sheet, the diagnostics, the gear
 * item, and the Voice Feature route. It is read once at build time and is
 * deliberately not a development-environment check: A5 must be measured in a
 * release build.
 */
export const DICTATION_ENABLED = process.env.EXPO_PUBLIC_DICTATION === "1";
