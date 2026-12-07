import { SttError } from "./contracts";

/** What the platform answered the microphone request with. */
export type MicrophoneAnswer = "granted" | "denied" | "never-ask-again";

/**
 * The engine's microphone rule: only a granted answer opens the microphone.
 * A denial is the `permission` stage error the dictation surface's caption shows, never a
 * platform exception; the real adapter asks the OS through React Native and
 * this rule gives that answer the one meaning the surface knows.
 */
export async function ensureMicrophonePermission(
  ask: () => Promise<MicrophoneAnswer>,
): Promise<void> {
  const answer = await ask();

  if (answer !== "granted") throw new SttError("permission", "Microphone off.");
}
