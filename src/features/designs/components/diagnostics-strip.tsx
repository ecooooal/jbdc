import { ChevronDown, ChevronUp } from "lucide-react-native";
import { Pressable, View } from "react-native";
import type { DictationRun, DictationSettings } from "@/features/speech";
import { Icon } from "@/shared/components/ui/icon";
import { Text } from "@/shared/components/ui/text";
import type { DictationEvent, DictationState } from "../lib/dictation-reducer";

/** Times read in seconds with one decimal, the shape the A5 table uses. */
function seconds(ms: number): string {
  return `${(ms / 1_000).toFixed(1)}s`;
}

/** A count and its noun, singular or plural. */
function count(value: number, noun: string): string {
  return `${value} ${noun}${value === 1 ? "" : "s"}`;
}

/** The collapsed line: audio, finalize time, drafts, and slices, in mono. */
function summaryLine(run: DictationRun): string {
  return `audio ${seconds(run.audioMs)} · final ${seconds(run.finalizeMs)} · ${count(
    run.draftCount,
    "draft",
  )} · ${count(run.sliceCount, "slice")}`;
}

/** The four times one run took, from the start request to the settled text. */
function timingLine(run: DictationRun): string {
  const firstSpeech = run.firstSpeechMs === null ? "none" : seconds(run.firstSpeechMs);

  return `audio ${seconds(run.audioMs)} · activation ${seconds(
    run.activationMs,
  )} · first speech ${firstSpeech} · final ${seconds(run.finalizeMs)}`;
}

/** One reason per closed slice, in the order the slices ended. */
function endsLine(run: DictationRun): string {
  if (run.sliceEndReasons.length === 0) return "slices ended: none";

  return run.sliceEndReasons.map((reason, index) => `slice ${index} ${reason}`).join(" · ");
}

/** The raw final text even when it was discarded, with its full character count. */
function rawFinalLine(run: DictationRun): string {
  return `raw final ${run.rawFinalCharacters} chars: ${
    run.rawFinalPreview === "" ? "(empty)" : run.rawFinalPreview
  }`;
}

/** The settings the run used, not the ones the strip is currently set to. */
function settingsLine(settings: DictationSettings): string {
  const logprob = settings.minAvgLogprob === null ? "unset" : String(settings.minAvgLogprob);

  return `settings: drafts ${settings.drafts ? "on" : "off"} · slice ${
    settings.maxSliceSeconds
  }s · source ${settings.audioSource} · logprob ${logprob}`;
}

/**
 * Edit's flag-build diagnostics: a collapsible strip pinned under the header.
 * Collapsed, it is one mono line for the last Dictation; expanded, it shows
 * that run's times, counts, per-slice ends, raw final text, and the settings it
 * used. It keeps the last run in memory and writes no file or database row.
 */
export function DiagnosticsStrip({
  state,
  send,
}: {
  state: DictationState;
  send: (event: DictationEvent) => void;
}) {
  const run = state.lastRun;

  return (
    <View testID="diagnostics-strip" className="border-border bg-surface border-y px-4 py-2">
      <Pressable
        testID="diagnostics-toggle"
        accessibilityRole="button"
        accessibilityLabel="Diagnostics"
        accessibilityHint="Shows or hides the last dictation run"
        accessibilityState={{ expanded: state.diagnosticsExpanded }}
        onPress={() => send({ type: "diagnostics-toggled" })}
        className="flex-row items-center gap-2"
      >
        <Text
          testID="diagnostics-summary"
          variant="monoSm"
          className="text-muted-foreground flex-1"
          numberOfLines={1}
        >
          {run ? summaryLine(run) : "No run yet"}
        </Text>
        <Icon
          as={state.diagnosticsExpanded ? ChevronUp : ChevronDown}
          className="text-muted-foreground size-4"
        />
      </Pressable>

      {state.diagnosticsExpanded ? (
        <View testID="diagnostics-details" className="mt-2 gap-1">
          {run ? (
            <>
              <Text variant="monoSm">{timingLine(run)}</Text>
              <Text variant="monoSm">
                {count(run.draftCount, "draft")} · {count(run.sliceCount, "slice")}
              </Text>
              <Text variant="monoSm">{endsLine(run)}</Text>
              <Text variant="monoSm">{rawFinalLine(run)}</Text>
              <Text variant="monoSm">{settingsLine(run.settings)}</Text>
            </>
          ) : (
            <Text variant="monoSm" className="text-muted-foreground">
              No run yet
            </Text>
          )}
        </View>
      ) : null}
    </View>
  );
}
