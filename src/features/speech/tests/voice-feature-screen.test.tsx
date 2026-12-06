import { act, render, screen, userEvent } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { SPEECH_MODEL_TOTAL_BYTES } from "../lib/model-manifest";
import { VoiceFeatureScreen } from "../react";
import { createFakeSpeech } from "../testing";

const INITIAL_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

/** The screen inside the safe-area seam a real launch supplies. */
async function renderVoiceFeature(speech: ReturnType<typeof createFakeSpeech>) {
  return render(
    <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
      <VoiceFeatureScreen speech={speech} />
    </SafeAreaProvider>,
  );
}

test("shows the Voice Feature block, its size, and the not-downloaded state", async () => {
  await renderVoiceFeature(createFakeSpeech());

  expect(await screen.findByText("Not downloaded")).toBeTruthy();
  expect(screen.getByRole("heading", { name: "Voice Feature" })).toBeTruthy();
  expect(screen.getByText("82.7 MB")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Download" })).toBeTruthy();
  expect(screen.queryByRole("progressbar")).toBeNull();
});

test("downloads with a determinate bar and bytes, then reads Ready offline", async () => {
  const speech = createFakeSpeech({ holdDownload: true });
  const user = userEvent.setup();

  await renderVoiceFeature(speech);
  await screen.findByText("Not downloaded");

  await user.press(screen.getByRole("button", { name: "Download" }));

  expect(screen.getByText("Downloading 0.0 of 82.7 MB")).toBeTruthy();
  expect(screen.getByRole("progressbar")).toHaveAccessibilityValue({ max: 100, now: 0 });
  expect(screen.queryByRole("button", { name: "Download" })).toBeNull();

  await act(async () => {
    speech.reportDownloadProgress(12_400_000);
  });

  expect(screen.getByText("Downloading 12.4 of 82.7 MB")).toBeTruthy();
  expect(screen.getByRole("progressbar")).toHaveAccessibilityValue({ max: 100, now: 15 });

  await act(async () => {
    speech.reportDownloadProgress(SPEECH_MODEL_TOTAL_BYTES);
  });

  expect(screen.getByText("Downloading 82.7 of 82.7 MB")).toBeTruthy();
  expect(screen.getByRole("progressbar")).toHaveAccessibilityValue({ max: 100, now: 100 });

  await act(async () => {
    speech.finishDownload();
  });

  expect(await screen.findByText("Ready offline")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Delete" })).toBeTruthy();
  expect(screen.queryByRole("progressbar")).toBeNull();
});

test("a failed download offers Retry and resumes at the bytes it kept", async () => {
  const speech = createFakeSpeech({
    holdDownload: true,
    readiness: { status: "not-downloaded", resumableBytes: 12_400_000 },
  });
  const user = userEvent.setup();

  await renderVoiceFeature(speech);
  await screen.findByText("Not downloaded");

  await user.press(screen.getByRole("button", { name: "Download" }));
  expect(screen.getByText("Downloading 12.4 of 82.7 MB")).toBeTruthy();

  await act(async () => {
    speech.failDownload("The Voice Feature download stopped. Try again.");
  });

  expect(await screen.findByText("Download failed")).toBeTruthy();
  expect(screen.getByText("The Voice Feature download stopped. Try again.")).toBeTruthy();

  await user.press(screen.getByRole("button", { name: "Retry" }));

  expect(screen.getByText("Downloading 12.4 of 82.7 MB")).toBeTruthy();

  await act(async () => {
    speech.finishDownload();
  });

  expect(await screen.findByText("Ready offline")).toBeTruthy();
});

test("Delete asks on the shared sheet before it removes the Voice Feature", async () => {
  const speech = createFakeSpeech({ readiness: { status: "ready" } });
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

test("never names the recognizer or a model file", async () => {
  await renderVoiceFeature(createFakeSpeech());

  expect(await screen.findByText("Not downloaded")).toBeTruthy();
  expect(screen.queryByText(/whisper|silero|tiny\.en|base\.en|q8_0|ggml/i)).toBeNull();
});
