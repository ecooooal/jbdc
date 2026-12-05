/**
 * When one recording ends. The rule is pure: the engine tracks the facts while
 * a recording runs, and this module decides which of them has been reached.
 * The Expo adapter only maps the answer to its events and stops.
 */

/** Five seconds with no speech settles a recording, or discards a silent press. */
export const SILENCE_LIMIT_MS = 5_000;
/** A forgotten recording stops at sixty seconds whatever it heard. */
export const RECORDING_LIMIT_MS = 60_000;

/** What the engine does next with the running recording. */
export type RecordingAction = "continue" | "settle" | "discard" | "limit";

export type RecordingFacts = {
  /** Whether the VAD has reported any speech since the recording began. */
  heardSpeech: boolean;
  /** Milliseconds since the last speech, or since the recording began. */
  idleMs: number;
  /** Milliseconds since the recording began. */
  elapsedMs: number;
};

/**
 * The limit wins over silence: sixty elapsed seconds end the recording even if
 * the last speech is not yet five seconds old. Before that, five idle seconds
 * settle a recording that heard speech and discard a press that heard none.
 */
export function recordingAction({
  heardSpeech,
  idleMs,
  elapsedMs,
}: RecordingFacts): RecordingAction {
  if (elapsedMs >= RECORDING_LIMIT_MS) return "limit";

  if (idleMs < SILENCE_LIMIT_MS) return "continue";

  return heardSpeech ? "settle" : "discard";
}
