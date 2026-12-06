import { act, screen, userEvent, waitFor } from "@testing-library/react-native";
import { Dimensions } from "react-native";
import { getDesign } from "@/features/designs";
import { listDesignEvents } from "@/features/history";
import type { Speech } from "@/features/speech";
import { createFakeSpeech, type FakeSpeech } from "@/features/speech/testing";
import {
  database,
  newDesign,
  renderEdit,
  setupEditDesignFixtures,
} from "./edit-design-screen-fixtures";
// The dictation surface exists only in the flag build; these suites render
// that build against the fake speech object.
jest.mock("@/shared/lib/dictation-flag", () => ({ DICTATION_ENABLED: true }));
jest.mock("expo-router", () => jest.requireActual("./edit-router-mock"));

setupEditDesignFixtures();

/** A fake whose Voice Feature is downloaded and whose microphone is granted. */
function readySpeech(): FakeSpeech {
  return createFakeSpeech({ readiness: { status: "ready" } });
}

/** Renders Edit, lets the readiness read and permission request settle, and returns the fake. */
async function openDictation(speech: Speech, designId: string) {
  const view = await renderEdit(designId, { speech });

  // The disk read, the permission request, and the prepare are microtasks.
  await act(async () => {});
  await act(async () => {});

  return view;
}

/** Presses the one control and waits for the microphone to report open. */
async function startRecording() {
  await userEvent.press(screen.getByTestId("dictation-control"));
  await waitFor(() => expect(screen.getByText("Listening")).toBeTruthy());
}

/** Reports one engine fact, the way the real subscription carries it. */
async function hear(speech: FakeSpeech, event: Parameters<FakeSpeech["emit"]>[0]) {
  await act(async () => {
    speech.emit(event);
  });
}

describe("dictating on Edit", () => {
  test("the floating control starts the recording and the band listens", async () => {
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);
    await startRecording();

    expect(screen.getByTestId("dictation-band")).toBeTruthy();
    expect(screen.getByTestId("dictation-control")).toBeTruthy();
    expect(speech.engineCalls).toEqual(["request-permission", "prepare", "start"]);
  });

  test("live drafts accumulate in the band and the second press settles the text", async () => {
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);
    await startRecording();

    await hear(speech, { type: "provisional", sliceIndex: 0, text: "Bias cut" });
    await hear(speech, { type: "slice-settled", sliceIndex: 0, text: "Bias cut" });
    await hear(speech, { type: "provisional", sliceIndex: 1, text: "in silk" });

    expect(screen.getByTestId("dictation-lines")).toHaveTextContent("Bias cut in silk");

    await userEvent.press(screen.getByTestId("dictation-control"));

    await waitFor(() => expect(screen.getByText("Heard")).toBeTruthy());
    expect(screen.getByText("Bias cut in silk")).toBeTruthy();
    expect(speech.engineCalls).toEqual(["request-permission", "prepare", "start", "stop"]);
  });

  test("the settled paragraph grows to eight lines and starts its scroll at the top", async () => {
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);
    await startRecording();
    await hear(speech, { type: "provisional", sliceIndex: 0, text: "Bias cut in silk" });
    await userEvent.press(screen.getByTestId("dictation-control"));

    await waitFor(() => expect(screen.getByTestId("dictation-scroll")).toBeTruthy());

    const scroll = screen.getByTestId("dictation-scroll");
    const { fontScale } = Dimensions.get("window");

    expect(scroll).toHaveProp("contentOffset", { x: 0, y: 0 });
    expect(scroll).toHaveStyle({ maxHeight: 20 * 8 * fontScale });
    expect(scroll).toHaveTextContent("Bias cut in silk");
  });

  test("a dictation writes nothing to the database", async () => {
    const design = newDesign();
    const before = getDesign(database, design.id);
    const speech = readySpeech();

    await openDictation(speech, design.id);
    await startRecording();
    await hear(speech, { type: "provisional", sliceIndex: 0, text: "Bias cut" });
    await userEvent.press(screen.getByTestId("dictation-control"));
    await waitFor(() => expect(screen.getByText("Heard")).toBeTruthy());

    expect(getDesign(database, design.id)).toEqual(before);
    expect(listDesignEvents(database, design.id)).toEqual([]);
  });
});
