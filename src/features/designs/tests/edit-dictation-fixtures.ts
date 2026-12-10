/**
 * Fixtures shared by Edit's rendered dictation suites. `openDictation` mounts
 * the screen against the fake speech object and lets the readiness read and
 * permission request settle; the rest drive one recording from the control or
 * the fake engine. The mutable keyboard is exported for each suite's local
 * controller mock, and `resetKeyboard` clears it between tests.
 */
import { act, screen, userEvent, waitFor } from "@testing-library/react-native";
import { AppState } from "react-native";
import type { LlmExtractor, VoiceFeatureBenchmark } from "@/features/pipeline";
import type { Speech } from "@/features/speech";
import { createFakeSpeech, type FakeSpeech } from "@/features/speech/testing";
import { renderEdit } from "./edit-design-screen-fixtures";

type KeyboardListener = (event: { height: number }) => void;

/** The keyboard the stand-in controller reports and the listeners it keeps. */
export const mockKeyboard = { visible: false, height: 0 };
export const mockKeyboardListeners = new Map<string, KeyboardListener[]>();

/** A fake whose Voice Feature is downloaded and whose microphone is granted. */
export function readySpeech(): FakeSpeech {
  return createFakeSpeech({ readiness: { status: "ready" } });
}

/** Renders Edit, lets the readiness read and permission request settle, and returns the fake. */
export async function openDictation(
  speech: Speech,
  designId: string,
  benchmark?: VoiceFeatureBenchmark,
  extractor?: LlmExtractor,
) {
  const view = await renderEdit(designId, { speech, benchmark, extractor });

  // The disk read, the permission request, and the prepare are microtasks.
  await act(async () => {});
  await act(async () => {});

  return view;
}

/** Presses the control and waits for the sheet the tap opens to say it is listening. */
export async function startRecording() {
  await userEvent.press(screen.getByTestId("dictation-control"));
  // The sheet is present immediately; its head carries the live state.
  await waitFor(() => expect(screen.getByText("Listening")).toBeTruthy());
}

/** Reports one engine fact, the way the real subscription carries it. */
export async function hear(speech: FakeSpeech, event: Parameters<FakeSpeech["emit"]>[0]) {
  await act(async () => {
    speech.emit(event);
  });
}

/** Moves the stand-in keyboard and lets every screen and sheet listener hear it. */
export async function moveKeyboard(visible: boolean) {
  mockKeyboard.visible = visible;
  await act(async () => {
    for (const listener of mockKeyboardListeners.get(
      visible ? "keyboardWillShow" : "keyboardWillHide",
    ) ?? []) {
      listener({ height: 300 });
    }
  });
}

/** Restores the stand-in keyboard between tests. */
export function resetKeyboard(): void {
  mockKeyboard.visible = false;
  mockKeyboardListeners.clear();
}

/** Keeps the screen's AppState listeners so a test can background the app. */
export function watchAppState() {
  const listeners: ((status: string) => void)[] = [];

  jest.spyOn(AppState, "addEventListener").mockImplementation(((
    _type: string,
    handler: (status: string) => void,
  ) => {
    listeners.push(handler);

    return { remove: jest.fn() };
  }) as never);

  return listeners;
}
