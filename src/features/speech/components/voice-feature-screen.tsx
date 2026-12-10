import { router } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { useEffect, useMemo } from "react";
import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/shared/components/ui/button";
import { Icon } from "@/shared/components/ui/icon";
import { Progress } from "@/shared/components/ui/progress";
import { Text } from "@/shared/components/ui/text";
import { ConfirmSheet } from "@/shared/components/confirm-sheet";
import { useReducerRunner } from "@/shared/hooks/use-reducer-runner";
import type { Speech } from "../lib/contracts";
import type { SpeechModelManifest } from "../lib/model-manifest";
import {
  createInitialVoiceFeatureState,
  createVoiceFeatureReducer,
  type VoiceFeatureEffect,
  type VoiceFeatureEvent,
} from "../lib/voice-feature-reducer";
import type { VoiceFileProgress, VoiceReadinessState } from "../lib/voice-readiness-reducer";

/** The manifest's published total, the denominator of the aggregate progress. */
function totalBytes(manifest: SpeechModelManifest): number {
  return manifest.files.reduce((total, file) => total + file.bytes, 0);
}

/**
 * The running bytes as the status line's first amount, in tenths of a
 * megabyte. At the total the amount is the published label's own number, so a
 * finished download reads exactly the label the block shows.
 */
function megabytesLabel(bytes: number, manifest: SpeechModelManifest): string {
  if (bytes >= totalBytes(manifest)) return manifest.totalLabel.replace(" MB", "");

  return (bytes / 1_000_000).toFixed(1);
}

/** The block's one status line, by readiness state. */
function statusLine(state: VoiceReadinessState, manifest: SpeechModelManifest): string {
  switch (state.status) {
    case "not-downloaded":
      return "Not downloaded";
    case "downloading":
      return `Downloading ${megabytesLabel(state.bytes, manifest)} of ${manifest.totalLabel}`;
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

/** One file's determinate bar value, as whole percent of its published size. */
function filePercent(file: VoiceFileProgress): number {
  if (file.totalBytes <= 0) return 100;

  return Math.min(100, Math.round((file.bytes / file.totalBytes) * 100));
}

/** The delivery's one sentence, or a calm fallback when it carried none. */
function failureSentence(caught: unknown): string {
  return caught instanceof Error ? caught.message : "The Voice Feature did not finish. Try again.";
}

/**
 * One file's determinate bar. The shared `Progress` draws the fill, but it
 * reads its value on the indicator alone; the wrapper carries the one role and
 * value a screen reader announces, so the bar is read as 28%, not as empty.
 * The label counts files rather than naming them, so no model name reaches
 * the screen.
 */
function DownloadProgress({ percent, label }: { percent: number; label: string }) {
  return (
    <View
      accessible
      role="progressbar"
      accessibilityLabel={label}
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
  send: (event: VoiceFeatureEvent) => void;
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
          onPress={() => send({ type: "delete-requested" })}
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
 * build: one block naming the feature and its manifest's one total, the
 * readiness status line, one determinate bar per manifest file while
 * downloading, and the one action the state allows. Download and Retry perform
 * the delivery; Delete asks on the shared sheet before it removes anything.
 * The readiness rule is the speech package's `createVoiceReadinessReducer(files)`,
 * built over the delivery's manifest, and the question is this surface's reducer. No
 * model name reaches the screen.
 */
export function VoiceFeatureScreen({
  speech,
  releaseCompanionContext,
}: {
  speech: Speech;
  /** Releases a companion resident context the route composed beside speech, where one exists. */
  releaseCompanionContext?: () => Promise<void>;
}) {
  // One call per declared effect; the delivery's answer comes back as the fact
  // the reducer decides on, and a failure keeps the file's bytes for Retry.
  const perform = (effect: VoiceFeatureEffect, dispatch: (event: VoiceFeatureEvent) => void) => {
    switch (effect.type) {
      case "download":
        speech.delivery
          .download((bytes) => dispatch({ type: "download-progress", bytes }))
          .then(
            () => dispatch({ type: "download-finished" }),
            (caught: unknown) =>
              dispatch({ type: "download-failed", message: failureSentence(caught) }),
          );
        return;

      case "verify":
        speech.delivery.verify().then(
          () => dispatch({ type: "verify-finished" }),
          async (caught: unknown) => {
            let resumableBytes = 0;

            try {
              const reading = await speech.delivery.read();
              resumableBytes = reading.status === "not-downloaded" ? reading.resumableBytes : 0;
            } catch {
              resumableBytes = 0;
            }

            dispatch({
              type: "verify-failed",
              message: failureSentence(caught),
              resumableBytes,
            });
          },
        );
        return;

      case "delete":
        // The resident contexts hold the files open, so they go before the
        // delivery removes them — the engine's own, then any companion
        // context the route composed beside it; one outcome reports the calls.
        speech.engine
          .release()
          .then(() => releaseCompanionContext?.())
          .then(() => speech.delivery.delete())
          .then(
            () => dispatch({ type: "deleted" }),
            () => dispatch({ type: "delete-failed" }),
          );
        return;
    }
  };

  const manifest = speech.delivery.manifest;
  const reducer = useMemo(() => createVoiceFeatureReducer(manifest.files), [manifest.files]);

  const [state, send] = useReducerRunner(reducer, createInitialVoiceFeatureState, perform);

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
        if (!active) return;

        send({ type: "read-failed" });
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
              {manifest.totalLabel}
            </Text>
            <Text>{statusLine(state.readiness, manifest)}</Text>

            {state.readiness.status === "downloading" ? (
              <View className="gap-2">
                {state.readiness.files.map((file, index, files) => (
                  <DownloadProgress
                    key={file.fileName}
                    percent={filePercent(file)}
                    label={`Voice Feature download progress, file ${index + 1} of ${files.length}`}
                  />
                ))}
              </View>
            ) : null}

            {state.readiness.status === "failed" ? (
              <Text variant="muted">{state.readiness.message}</Text>
            ) : null}

            <PrimaryAction state={state.readiness} send={send} />
          </View>
        </View>
      </ScrollView>

      <ConfirmSheet
        open={state.confirmingDelete}
        testID="delete-voice-feature-sheet"
        title="Delete the Voice Feature?"
        closeLabel="Close delete voice feature"
        confirmLabel="Delete"
        confirmAccessibilityLabel="Delete the Voice Feature"
        onCancel={() => send({ type: "delete-dismissed" })}
        onConfirm={() => send({ type: "delete-pressed" })}
      >
        This removes the Voice Feature from this phone. You can download it again.
      </ConfirmSheet>
    </SafeAreaView>
  );
}
