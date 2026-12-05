import { render, screen, userEvent } from "@testing-library/react-native";
import { useState } from "react";
import { Pressable, Text } from "react-native";
import { SttError } from "@/features/speech";
import { SpeechProvider, useSpeech } from "@/features/speech/react";
import { createFakeSpeech } from "@/features/speech/testing";

/**
 * The provider's rendered probe: it reaches speech only through the entry
 * points, and reports what the engine's microphone request answered. The
 * app's Edit surface receives the same object the same way.
 */
function PermissionProbe() {
  const speech = useSpeech();
  const [answer, setAnswer] = useState("waiting");

  async function ask() {
    try {
      await speech.engine.requestPermission();
      setAnswer("granted");
    } catch (caught) {
      setAnswer(caught instanceof SttError ? caught.stage : "unknown");
    }
  }

  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Ask for the microphone" onPress={ask}>
      <Text>{answer}</Text>
    </Pressable>
  );
}

async function askForTheMicrophone(speech: ReturnType<typeof createFakeSpeech>) {
  const user = userEvent.setup();

  await render(
    <SpeechProvider speech={speech}>
      <PermissionProbe />
    </SpeechProvider>,
  );

  await user.press(screen.getByRole("button", { name: "Ask for the microphone" }));
}

test("the provider hands the fake speech object to a rendered probe", async () => {
  await askForTheMicrophone(createFakeSpeech());

  expect(screen.getByText("granted")).toBeTruthy();
});

test("a denied microphone reaches the probe as the permission stage", async () => {
  await askForTheMicrophone(createFakeSpeech({ permission: "denied" }));

  expect(screen.getByText("permission")).toBeTruthy();
});
