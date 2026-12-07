import type { TranscriptSlice } from "./transcript";

/**
 * One slice's final as the rule recorded it, beside whether the incoming final
 * arrived for a slice that was already settled.
 */
export type FinalRecording = {
  /** Whether a final for this slice was already recorded. */
  known: boolean;
  /** The finals by slice index; the incoming final is recorded only on its first. */
  finals: ReadonlyMap<number, TranscriptSlice>;
};

/**
 * Records one slice's final. The first final for a slice is authoritative: a
 * repeated final reports known and leaves the recorded text, segments, and
 * start alone, so the sheet and the stop-time Transcript can never disagree.
 */
export function recordFinal(
  finals: ReadonlyMap<number, TranscriptSlice>,
  final: TranscriptSlice,
): FinalRecording {
  if (finals.has(final.sliceIndex)) return { known: true, finals };

  const next = new Map(finals);
  next.set(final.sliceIndex, final);
  return { known: false, finals: next };
}
