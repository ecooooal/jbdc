import { recordFinal } from "../lib/final-rule";
import type { TranscriptSlice } from "../lib/transcript";

function slice(overrides: Partial<TranscriptSlice>): TranscriptSlice {
  return {
    sliceIndex: 0,
    startSample: 0,
    text: "",
    segments: [],
    ...overrides,
  };
}

describe("the first-final rule", () => {
  test("a slice's first final is recorded and reports not known", () => {
    const final = slice({ text: "Bias cut", segments: [{ text: "Bias cut", t0: 0, t1: 10 }] });

    const recording = recordFinal(new Map(), final);

    expect(recording.known).toBe(false);
    expect(recording.finals.get(0)).toBe(final);
  });

  test("a second final for a settled slice reports known and leaves the recorded text unchanged", () => {
    const settled = recordFinal(new Map(), slice({ text: "Bias cut" }));

    const repeated = recordFinal(settled.finals, slice({ text: "Bias cut in silk" }));

    expect(repeated.known).toBe(true);
    expect(repeated.finals.get(0)?.text).toBe("Bias cut");
  });
});
