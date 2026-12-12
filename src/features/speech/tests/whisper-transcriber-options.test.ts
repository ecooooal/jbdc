import { DEFAULT_DICTATION_SETTINGS, type DictationSettings } from "../lib/contracts";
import { buildWhisperTranscriberOptions } from "../lib/whisper-transcriber-options";
import { renderWhisperLexiconPrompt } from "../lib/whisper-lexicon";

function optionsFor(settings: DictationSettings = DEFAULT_DICTATION_SETTINGS) {
  return buildWhisperTranscriberOptions({ settings });
}

describe("the engine's transcriber options", () => {
  test("the initial prompt is the rendered whisper-lexicon", () => {
    expect(optionsFor().initialPrompt).toBe(renderWhisperLexiconPrompt());
  });

  test("no previous slice is chained into a prompt", () => {
    expect(optionsFor().promptPreviousSlices).toBe(false);
  });

  test("the low-confidence drop threshold ships on", () => {
    expect(DEFAULT_DICTATION_SETTINGS.minAvgLogprob).toBe(-0.8);
    expect(optionsFor().minAvgLogprob).toBe(-0.8);
  });

  test("the strip's off setting leaves the floor unset for one run", () => {
    const unset: DictationSettings = { ...DEFAULT_DICTATION_SETTINGS, minAvgLogprob: null };

    expect(optionsFor(unset).minAvgLogprob).toBeUndefined();
  });
});
