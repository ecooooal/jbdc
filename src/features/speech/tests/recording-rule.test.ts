import { recordingAction } from "../lib/recording-rule";

const HEARD = { heardSpeech: true, idleMs: 0, elapsedMs: 0 };

describe("the recording-end rule", () => {
  test("a recording with recent speech continues", () => {
    expect(recordingAction({ ...HEARD, idleMs: 4_999 })).toBe("continue");
  });

  test("five seconds after the last speech settles the recording", () => {
    expect(recordingAction({ ...HEARD, idleMs: 5_000 })).toBe("settle");
  });

  test("five idle seconds with nothing heard discards the recording", () => {
    expect(recordingAction({ heardSpeech: false, idleMs: 5_000, elapsedMs: 5_000 })).toBe(
      "discard",
    );
  });

  test("sixty seconds ends the recording at its limit", () => {
    expect(recordingAction({ ...HEARD, idleMs: 0, elapsedMs: 60_000 })).toBe("limit");
  });
});
