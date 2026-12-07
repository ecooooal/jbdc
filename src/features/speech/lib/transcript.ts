import type { Transcript, TranscriptSegment } from "./contracts";

/**
 * One slice's final as the engine collects it. whisper.rn reports a slice's
 * segment times in 10 ms units relative to the slice, and `startSample` is the
 * slice's first sample on the 16 kHz stream.
 */
export type TranscriptSlice = {
  /** The slice's place on the recording, from 0. */
  sliceIndex: number;
  /** The slice's first sample on the 16 kHz stream. */
  startSample: number;
  /** The slice's final text as whisper reported it; surrounding space is dropped. */
  text: string;
  /** whisper's segments, in 10 ms units relative to the slice. */
  segments: readonly { text: string; t0: number; t1: number }[];
};

/** The recording facts that are not about one slice. */
export type TranscriptFacts = {
  language: string;
  /** The captured audio's duration. */
  audioMs: number;
  /** Tap-off to the settled Transcript. */
  finalizeMs: number;
};

/** 16 kHz is 160 samples per whisper 10 ms unit, so samples / 160 is the offset. */
const SAMPLES_PER_SEGMENT_UNIT = 160;

/**
 * Puts every slice's segments on the one recording timeline — `startSample /
 * 160 + t0` — records the slice each came from, and joins the finals by slice
 * index with one space. A blank final or segment is dropped, so no double
 * space reaches the dictation sheet.
 */
export function buildTranscript(
  slices: readonly TranscriptSlice[],
  facts: TranscriptFacts,
): Transcript {
  const ordered = [...slices].sort((a, b) => a.sliceIndex - b.sliceIndex);
  const segments: TranscriptSegment[] = [];
  const finals: string[] = [];

  for (const slice of ordered) {
    const offset = slice.startSample / SAMPLES_PER_SEGMENT_UNIT;

    for (const segment of slice.segments) {
      const text = segment.text.trim();
      if (text === "") continue;

      segments.push({
        text,
        t0: offset + segment.t0,
        t1: offset + segment.t1,
        sliceIndex: slice.sliceIndex,
      });
    }

    const finalText = slice.text.trim();
    if (finalText !== "") finals.push(finalText);
  }

  return {
    text: finals.join(" "),
    segments,
    language: facts.language,
    audioMs: facts.audioMs,
    finalizeMs: facts.finalizeMs,
  };
}
