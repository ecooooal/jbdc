import { act, render, screen, userEvent } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { VOICE_FEATURE_MANIFEST } from "@/features/pipeline";
import { VoiceFeatureScreen } from "../react";
import { createFakeSpeech } from "../testing";

const TOTAL_BYTES = VOICE_FEATURE_MANIFEST.files.reduce((total, file) => total + file.bytes, 0);

const INITIAL_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

/** The screen inside the safe-area seam a real launch supplies, over the app's manifest. */
async function renderVoiceFeature(
  speech = createFakeSpeech({ manifest: VOICE_FEATURE_MANIFEST }),
  releaseCompanionContext?: () => Promise<void>,
) {
  return render(
    <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
      <VoiceFeatureScreen speech={speech} releaseCompanionContext={releaseCompanionContext} />
    </SafeAreaProvider>,
  );
}

test("shows the Voice Feature block, its 662 MB, and the not-downloaded state", async () => {
  await renderVoiceFeature();

  expect(await screen.findByText("Not downloaded")).toBeTruthy();
  expect(screen.getByRole("heading", { name: "Voice Feature" })).toBeTruthy();
  expect(screen.getByText("662 MB")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Download" })).toBeTruthy();
  expect(screen.queryByRole("progressbar")).toBeNull();
});

test("downloads one bar per file and the aggregate bytes, then reads Ready offline", async () => {
  const speech = createFakeSpeech({ manifest: VOICE_FEATURE_MANIFEST, holdDownload: true });
  const user = userEvent.setup();

  await renderVoiceFeature(speech);
  await screen.findByText("Not downloaded");

  await user.press(screen.getByRole("button", { name: "Download" }));

  expect(screen.getByText("Downloading 0.0 of 662 MB")).toBeTruthy();
  expect(screen.getAllByRole("progressbar")).toHaveLength(3);
  for (const bar of screen.getAllByRole("progressbar")) {
    expect(bar).toHaveAccessibilityValue({ max: 100, now: 0 });
  }
  expect(screen.queryByRole("button", { name: "Download" })).toBeNull();

  await act(async () => {
    speech.reportDownloadProgress(12_400_000);
  });

  expect(screen.getByText("Downloading 12.4 of 662 MB")).toBeTruthy();
  // The first file's own bar moves; the two files after it stay empty.
  expect(screen.getAllByRole("progressbar")[0]).toHaveAccessibilityValue({ max: 100, now: 15 });
  expect(screen.getAllByRole("progressbar")[2]).toHaveAccessibilityValue({ max: 100, now: 0 });

  await act(async () => {
    speech.reportDownloadProgress(TOTAL_BYTES);
  });

  expect(screen.getByText("Downloading 662 of 662 MB")).toBeTruthy();
  for (const bar of screen.getAllByRole("progressbar")) {
    expect(bar).toHaveAccessibilityValue({ max: 100, now: 100 });
  }

  await act(async () => {
    speech.finishDownload();
  });

  expect(await screen.findByText("Ready offline")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Delete" })).toBeTruthy();
  expect(screen.queryByRole("progressbar")).toBeNull();
});

test("a failed download offers Retry and resumes at the bytes it kept", async () => {
  const speech = createFakeSpeech({
    manifest: VOICE_FEATURE_MANIFEST,
    holdDownload: true,
    readiness: { status: "not-downloaded", resumableBytes: 12_400_000 },
  });
  const user = userEvent.setup();

  await renderVoiceFeature(speech);
  await screen.findByText("Not downloaded");

  await user.press(screen.getByRole("button", { name: "Download" }));
  expect(screen.getByText("Downloading 12.4 of 662 MB")).toBeTruthy();

  await act(async () => {
    speech.failDownload("The Voice Feature download stopped. Try again.");
  });

  expect(await screen.findByText("Download failed")).toBeTruthy();
  expect(screen.getByText("The Voice Feature download stopped. Try again.")).toBeTruthy();

  await user.press(screen.getByRole("button", { name: "Retry" }));

  expect(screen.getByText("Downloading 12.4 of 662 MB")).toBeTruthy();

  await act(async () => {
    speech.finishDownload();
  });

  expect(await screen.findByText("Ready offline")).toBeTruthy();
});

test("Delete asks on the shared sheet before it removes the Voice Feature", async () => {
  const speech = createFakeSpeech({
    manifest: VOICE_FEATURE_MANIFEST,
    readiness: { status: "ready" },
  });
  const user = userEvent.setup();

  await renderVoiceFeature(speech);
  await screen.findByText("Ready offline");

  await user.press(screen.getByRole("button", { name: "Delete" }));

  expect(screen.getByRole("heading", { name: "Delete the Voice Feature?" })).toBeTruthy();
  expect(screen.getByText("Ready offline")).toBeTruthy();

  await user.press(screen.getByRole("button", { name: "Keep" }));

  expect(screen.queryByRole("heading", { name: "Delete the Voice Feature?" })).toBeNull();
  expect(screen.getByText("Ready offline")).toBeTruthy();

  await user.press(screen.getByRole("button", { name: "Delete" }));
  await user.press(screen.getByRole("button", { name: "Delete the Voice Feature" }));

  expect(await screen.findByText("Not downloaded")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Download" })).toBeTruthy();
  expect(speech.deleteSteps).toEqual(["release", "delete"]);
});

test("Delete releases the companion context between the engine release and the delivery delete", async () => {
  const speech = createFakeSpeech({
    manifest: VOICE_FEATURE_MANIFEST,
    readiness: { status: "ready" },
  });
  const user = userEvent.setup();
  const stepsAtCompanionRelease: string[] = [];

  await renderVoiceFeature(speech, async () => {
    stepsAtCompanionRelease.push(...speech.deleteSteps);
  });
  await screen.findByText("Ready offline");

  await user.press(screen.getByRole("button", { name: "Delete" }));
  await user.press(screen.getByRole("button", { name: "Delete the Voice Feature" }));

  expect(await screen.findByText("Not downloaded")).toBeTruthy();
  // The engine release had run, the delivery delete had not yet.
  expect(stepsAtCompanionRelease).toEqual(["release"]);
  expect(speech.deleteSteps).toEqual(["release", "delete"]);
});

test("never names the recognizer or a model file", async () => {
  await renderVoiceFeature();

  expect(await screen.findByText("Not downloaded")).toBeTruthy();
  expect(screen.queryByText(/whisper|silero|qwen|tiny\.en|base\.en|q8_0|ggml/i)).toBeNull();
});
