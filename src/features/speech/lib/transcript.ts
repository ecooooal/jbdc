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
 * The longest repeated phrase collapsed at a seam. Whisper repeats the tail it
 * was prompted with, so the duplicate is a sentence or two, never a page.
 */
const MAX_REPEATED_WORDS = 20;

/** One word can be intentional ("very very"), so only a phrase is collapsed. */
const MIN_REPEATED_WORDS = 2;

function words(text: string): string[] {
  return text.split(/\s+/).filter((word) => word !== "");
}

/** A word as the repeat check compares it: case and punctuation do not count. */
function normalizedWord(word: string): string {
  return word.toLowerCase().replace(/[\p{P}\p{S}]+/gu, "");
}

/**
 * True when the last `count` words repeat the `count` words before them. The
 * comparison ignores case and punctuation because Whisper re-punctuates the
 * tail it echoes.
 */
function repeatsTail(tokens: readonly string[], count: number): boolean {
  const start = tokens.length - count * 2;

  if (start < 0) return false;

  for (let index = 0; index < count; index += 1) {
    if (normalizedWord(tokens[start + index]) !== normalizedWord(tokens[start + count + index])) {
      return false;
    }
  }

  return true;
}

/**
 * Collapses a phrase Whisper repeated immediately after itself. The engine
 * prompts each slice with the previous ones, and on a short or silent slice the
 * model can echo that prompt instead of decoding new speech; the echo arrives
 * as a second copy of the transcript's tail, once, twice, or more. Only whole
 * phrases of two words or more are collapsed, so an intentional "very very" is
 * left alone.
 */
function withoutRepeatedPhrases(tokens: readonly string[]): string[] {
  const kept: string[] = [];

  for (const token of tokens) {
    kept.push(token);

    const longest = Math.min(MAX_REPEATED_WORDS, Math.floor(kept.length / 2));

    for (let count = longest; count >= MIN_REPEATED_WORDS; count -= 1) {
      if (repeatsTail(kept, count)) {
        kept.splice(kept.length - count, count);
        break;
      }
    }
  }

  return kept;
}

/**
 * Puts every slice's segments on the one recording timeline — `startSample /
 * 160 + t0` — records the slice each came from, and joins the finals by slice
 * index with one space. A blank final or segment is dropped, so no double
 * space reaches the dictation sheet, and a phrase the recognizer echoed from
 * its prompt is spoken once.
 */
export function buildTranscript(
  slices: readonly TranscriptSlice[],
  facts: TranscriptFacts,
): Transcript {
  const ordered = [...slices].sort((a, b) => a.sliceIndex - b.sliceIndex);
  const segments: TranscriptSegment[] = [];
  const finalTokens: string[] = [];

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

    for (const word of words(slice.text)) {
      finalTokens.push(word);
    }
  }

  return {
    text: withoutRepeatedPhrases(finalTokens).join(" "),
    segments,
    language: facts.language,
    audioMs: facts.audioMs,
    finalizeMs: facts.finalizeMs,
  };
}
