import { DEFAULT_DICTATION_SETTINGS } from "../index";
import { createFakeSpeech } from "../testing";

/**
 * The fake claims to mirror the real engine, and the surface's ordering rules
 * depend on that mirror: finals settle a slice before the one Transcript lands,
 * and the run's diagnostics line arrives before it. Nothing else pins the
 * order, so a drift here surfaces as a strange reducer failure instead.
 */
function reporting() {
  const speech = createFakeSpeech();
  const reported: string[] = [];

  speech.engine.subscribe((event) => reported.push(event.type));

  return { speech, reported };
}

describe("the fake speech engine", () => {
  test("a stop reports the open slice's final, the run, then the transcript", async () => {
    const { speech, reported } = reporting();

    await speech.engine.start(DEFAULT_DICTATION_SETTINGS);
    speech.emit({ type: "provisional", sliceIndex: 0, text: "Bias cut" });
    await speech.engine.stop();

    expect(reported).toEqual(["provisional", "slice-settled", "run", "transcript"]);
  });

  test("a slice already finalized is not reported again at stop", async () => {
    const { speech, reported } = reporting();

    await speech.engine.start(DEFAULT_DICTATION_SETTINGS);
    speech.emit({ type: "slice-settled", sliceIndex: 0, text: "Bias cut" });
    await speech.engine.stop();

    expect(reported).toEqual(["slice-settled", "run", "transcript"]);
  });

  test("a stop with no text reports the run and its empty transcript", async () => {
    const { speech, reported } = reporting();
    const transcripts: string[] = [];

    speech.engine.subscribe((event) => {
      if (event.type === "transcript") transcripts.push(event.transcript.text);
    });

    await speech.engine.start(DEFAULT_DICTATION_SETTINGS);
    await speech.engine.stop();

    expect(reported).toEqual(["run", "transcript"]);
    expect(transcripts).toEqual([""]);
  });
});
