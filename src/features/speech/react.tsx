import { createContext, useContext, type PropsWithChildren } from "react";
import type { Speech } from "./lib/contracts";

const SpeechContext = createContext<Speech | null>(null);

/**
 * Injects the one speech object into every surface. The app root builds the
 * whisper.rn engine and the file-system delivery; a rendered suite builds the
 * testing entry's fake. A surface reaches speech only through `useSpeech`.
 */
export function SpeechProvider({ speech, children }: PropsWithChildren<{ speech: Speech }>) {
  return <SpeechContext.Provider value={speech}>{children}</SpeechContext.Provider>;
}

export function useSpeech(): Speech {
  const speech = useContext(SpeechContext);

  if (speech === null) throw new Error("useSpeech must be used inside <SpeechProvider>.");

  return speech;
}
