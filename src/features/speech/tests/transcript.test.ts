import { buildTranscript, type TranscriptSlice } from "../lib/transcript";

function slice(overrides: Partial<TranscriptSlice>): TranscriptSlice {
  return {
    sliceIndex: 0,
    startSample: 0,
    text: "",
    segments: [],
    ...overrides,
  };
}

const FACTS = { language: "en", audioMs: 2_400, finalizeMs: 1_800 };

describe("the transcript builder", () => {
  test("a slice's segment times move onto the recording's 10 ms timeline", () => {
    const transcript = buildTranscript(
      [
        slice({
          sliceIndex: 1,
          startSample: 32_000,
          text: "cut",
          segments: [{ text: "cut", t0: 3, t1: 10 }],
        }),
      ],
      FACTS,
    );

    expect(transcript.segments).toEqual([{ text: "cut", t0: 203, t1: 210, sliceIndex: 1 }]);
  });

  test("each segment records the slice it came from", () => {
    const transcript = buildTranscript(
      [
        slice({
          sliceIndex: 0,
          segments: [
            { text: "the", t0: 0, t1: 5 },
            { text: "bias", t0: 5, t1: 12 },
          ],
        }),
        slice({
          sliceIndex: 1,
          startSample: 16_000,
          segments: [{ text: "cut", t0: 0, t1: 7 }],
        }),
      ],
      FACTS,
    );

    expect(transcript.segments.map((segment) => segment.sliceIndex)).toEqual([0, 0, 1]);
  });

  test("finals join by slice index with one space", () => {
    const transcript = buildTranscript(
      [
        slice({ sliceIndex: 2, startSample: 32_000, text: "  between  " }),
        slice({ sliceIndex: 0, text: " cut " }),
        slice({ sliceIndex: 1, startSample: 16_000, text: "the bias" }),
      ],
      FACTS,
    );

    expect(transcript.text).toBe("cut the bias between");
  });

  test("a phrase the recognizer echoed from its prompt is spoken once", () => {
    const transcript = buildTranscript(
      [
        slice({
          sliceIndex: 0,
          text: "I also wanna keep you. If you ever wanna play... You wanna do this one?",
        }),
        slice({
          sliceIndex: 1,
          startSample: 16_000,
          text: "You wanna do this one? You wanna do this one? I have another move",
        }),
      ],
      FACTS,
    );

    expect(transcript.text).toBe(
      "I also wanna keep you. If you ever wanna play... You wanna do this one? I have another move",
    );
  });

  test("a sentence repeated twice inside one final is spoken once", () => {
    const transcript = buildTranscript(
      [slice({ text: "Okay, let's do it. Okay, let's do it. Let's do it." })],
      FACTS,
    );

    expect(transcript.text).toBe("Okay, let's do it.");
  });

  test("a repeated phrase that is not adjacent is left alone", () => {
    const transcript = buildTranscript(
      [slice({ text: "the bias cut is in silk, not the bias cut" })],
      FACTS,
    );

    expect(transcript.text).toBe("the bias cut is in silk, not the bias cut");
  });

  test("a deliberately repeated word is left alone", () => {
    const transcript = buildTranscript([slice({ text: "The silk is very very soft." })], FACTS);

    expect(transcript.text).toBe("The silk is very very soft.");
  });

  test("the facts answer the language, audio, and finalize times", () => {
    const transcript = buildTranscript([slice({ text: "the bias" })], {
      language: "en",
      audioMs: 15_000,
      finalizeMs: 1_800,
    });

    expect(transcript).toEqual({
      text: "the bias",
      segments: [],
      language: "en",
      audioMs: 15_000,
      finalizeMs: 1_800,
    });
  });
});
