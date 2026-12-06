import { router } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { useEffect } from "react";
import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/shared/components/ui/button";
import { Icon } from "@/shared/components/ui/icon";
import { Progress } from "@/shared/components/ui/progress";
import { Text } from "@/shared/components/ui/text";
import { useReducerRunner } from "@/shared/hooks/use-reducer-runner";
import type { Speech } from "../lib/contracts";
import { SPEECH_MODEL_TOTAL_BYTES, SPEECH_MODEL_TOTAL_LABEL } from "../lib/model-manifest";
import {
  createInitialVoiceReadinessState,
  voiceReadinessReducer,
  type VoiceReadinessEvent,
  type VoiceReadinessState,
} from "../lib/voice-readiness-reducer";

/** The bytes below one decimal of a megabyte, as the status line names them. */
function megabytes(bytes: number): string {
  return (Math.min(bytes, SPEECH_MODEL_TOTAL_BYTES) / 1_000_000).toFixed(1);
}

/** The block's one status line, by readiness state. */
function statusLine(state: VoiceReadinessState): string {
  switch (state.status) {
    case "not-downloaded":
      return "Not downloaded";
    case "downloading":
      return `Downloading ${megabytes(state.bytes)} of ${SPEECH_MODEL_TOTAL_LABEL}`;
    case "verifying":
      return "Verifying";
    case "ready":
      return "Ready offline";
    case "deleting":
      return "Deleting";
    case "failed":
      return "Download failed";
  }
}

/** The determinate bar's value, as whole percent of the published total. */
function progressPercent(bytes: number): number {
  return Math.min(100, Math.round((bytes / SPEECH_MODEL_TOTAL_BYTES) * 100));
}

/**
 * The download's determinate bar. The shared `Progress` draws the fill, but it
 * reads its value on the indicator alone; the wrapper carries the one role and
 * value a screen reader announces, so the bar is read as 28%, not as empty.
 */
function DownloadProgress({ percent }: { percent: number }) {
  return (
    <View
      accessible
      role="progressbar"
      accessibilityLabel="Voice Feature download progress"
      accessibilityValue={{ min: 0, max: 100, now: percent }}
    >
      <Progress value={percent} accessible={false} role={undefined} />
    </View>
  );
}

/**
 * The one action the block offers, by readiness: Download starts or resumes the
 * feature, Retry resumes after a failure, and Delete is the ready state's way
 * out. A transition in flight offers no action, so a second press cannot start
 * a second download.
 */
function PrimaryAction({
  state,
  send,
}: {
  state: VoiceReadinessState;
  send: (event: VoiceReadinessEvent) => void;
}) {
  switch (state.status) {
    case "not-downloaded":
    case "failed":
      return (
        <Button className="self-start" onPress={() => send({ type: "download-pressed" })}>
          <Text>{state.status === "failed" ? "Retry" : "Download"}</Text>
        </Button>
      );
    case "ready":
      return (
        <Button
          variant="outline"
          className="self-start"
          accessibilityHint="Opens the delete question"
          onPress={() => send({ type: "delete-pressed" })}
        >
          <Text>Delete</Text>
        </Button>
      );
    default:
      return null;
  }
}

/**
 * The Voice Feature's one screen, reached from the Library's gear in the flag
 * build: one block naming the feature and its 44.5 MB, the readiness status
 * line, the determinate download bar and its bytes while downloading, and the
 * one action the state allows. The readiness rule is the speech package's
 * `voiceReadinessReducer`; this component renders it and reads the shared
 * delivery. No model name reaches the screen.
 */
export function VoiceFeatureScreen({ speech }: { speech: Speech }) {
  const [state, send] = useReducerRunner(
    voiceReadinessReducer,
    createInitialVoiceReadinessState,
    // Step 3 performs the delivery's work; the screen reads and renders it here.
    () => {},
  );

  // The screen opens by reading the one disk the shared delivery owns, so a
  // download that survived the last launch is ready or resumable at once.
  useEffect(() => {
    let active = true;

    speech.delivery.read().then(
      (reading) => {
        if (!active) return;

        send({
          type: "readiness-read",
          ready: reading.status === "ready",
          resumableBytes: reading.status === "not-downloaded" ? reading.resumableBytes : 0,
        });
      },
      () => {
        // A read that rejects is a programming fault, not a download outcome;
        // the screen keeps its initial not-downloaded state.
      },
    );

    return () => {
      active = false;
    };
  }, [send, speech]);

  return (
    <SafeAreaView style={{ flex: 1 }} className="bg-background" edges={["top", "left", "right"]}>
      <View className="flex-row items-center px-4 pt-2">
        <Button
          size="icon"
          variant="ghost"
          accessibilityLabel="Back to library"
          hitSlop={4}
          onPress={() => router.back()}
        >
          <Icon as={ChevronLeft} />
        </Button>
      </View>

      <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
        <View className="px-6 pb-12 pt-2">
          <View testID="voice-feature-block" className="border-border gap-3 rounded-xl border p-4">
            <Text variant="h4">Voice Feature</Text>
            <Text variant="mono" className="text-muted-foreground">
              {SPEECH_MODEL_TOTAL_LABEL}
            </Text>
            <Text>{statusLine(state)}</Text>

            {state.status === "downloading" ? (
              <DownloadProgress percent={progressPercent(state.bytes)} />
            ) : null}

            {state.status === "failed" ? <Text variant="muted">{state.message}</Text> : null}

            <PrimaryAction state={state} send={send} />
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
