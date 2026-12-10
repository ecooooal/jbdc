import { Redirect } from "expo-router";
import { useReleaseVoiceFeatureExtractor } from "@/features/pipeline/react";
import { useSpeech, VoiceFeatureScreen } from "@/features/speech/react";
import { DICTATION_ENABLED } from "@/shared/lib/dictation-flag";

/**
 * The Voice Feature route, reachable from the Library's gear in the flag
 * build. A production build has no door to it, so a deep link lands back in
 * the Library instead of exposing a screen the flag switched off.
 */
export default function VoiceFeatureRoute() {
  const speech = useSpeech();
  const releaseVoiceFeatureExtractor = useReleaseVoiceFeatureExtractor();

  if (!DICTATION_ENABLED) return <Redirect href="/" />;

  return (
    <VoiceFeatureScreen speech={speech} releaseCompanionContext={releaseVoiceFeatureExtractor} />
  );
}
