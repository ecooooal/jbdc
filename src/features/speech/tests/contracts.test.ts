import { SttError } from "../index";
import type { DictationRun, SpeechEngine, Transcript, VoiceDelivery } from "../index";

/**
 * The entry's type-only contracts. Naming them here makes `tsc` fail if one
 * leaves the entry, which is the only proof a type export can carry.
 */
export type EntryContracts = {
  engine: SpeechEngine;
  delivery: VoiceDelivery;
  transcript: Transcript;
  run: DictationRun;
};

describe("the speech contracts", () => {
  test("an SttError carries the stage that failed and the sentence the band shows", () => {
    const error = new SttError("permission", "Microphone off.");

    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(SttError);
    expect(error.name).toBe("SttError");
    expect(error.stage).toBe("permission");
    expect(error.message).toBe("Microphone off.");
  });
});
