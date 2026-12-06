import { render, screen, userEvent } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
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
  expect(screen.getByText("44.5 MB")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Download" })).toBeTruthy();
  expect(screen.queryByRole("progressbar")).toBeNull();
});

test("shows a determinate bar and the bytes while downloading", async () => {
  const user = userEvent.setup();

  await renderVoiceFeature(
    createFakeSpeech({
      readiness: { status: "not-downloaded", resumableBytes: 12_400_000 },
    }),
  );
  await screen.findByText("Not downloaded");

  await user.press(screen.getByRole("button", { name: "Download" }));

  expect(screen.getByText("Downloading 12.4 of 44.5 MB")).toBeTruthy();
  expect(screen.getByRole("progressbar")).toHaveAccessibilityValue({ max: 100, now: 28 });
  expect(screen.queryByRole("button", { name: "Download" })).toBeNull();
});

test("reads the shared delivery's ready state as Ready offline", async () => {
  await renderVoiceFeature(createFakeSpeech({ readiness: { status: "ready" } }));

  expect(await screen.findByText("Ready offline")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Delete" })).toBeTruthy();
  expect(screen.queryByRole("progressbar")).toBeNull();
});

test("never names the recognizer or a model file", async () => {
  await renderVoiceFeature(createFakeSpeech());

  expect(await screen.findByText("Not downloaded")).toBeTruthy();
  expect(screen.queryByText(/whisper|silero|tiny\.en|q8_0|ggml/i)).toBeNull();
});
