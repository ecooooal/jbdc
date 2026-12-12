import { ChevronDown, ChevronUp } from "lucide-react-native";
import { Pressable, View } from "react-native";
import type { ExtractionRun } from "@/features/extraction";
import type { BenchmarkRun } from "@/features/pipeline";
import type { DictationRun, DictationSettings } from "@/features/speech";
import { Button } from "@/shared/components/ui/button";
import { Icon } from "@/shared/components/ui/icon";
import { Input } from "@/shared/components/ui/input";
import { Switch } from "@/shared/components/ui/switch";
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

/** The last benchmark as the strip shows it: prefill and decode speeds, and the process's peak RSS after it. */
function benchmarkLine(run: BenchmarkRun): string {
  const rss =
    run.peakRssBytes === null ? "unknown" : `${Math.round(run.peakRssBytes / 1_000_000)} MB`;

  return `prefill ${run.prefillTokensPerSecond.toFixed(1)} tok/s · decode ${run.decodeTokensPerSecond.toFixed(
    1,
  )} tok/s · peak rss ${rss}`;
}

/** The last extraction's measured pace: its prefill time and decode rate. */
function extractionSummaryLine(run: ExtractionRun): string {
  return `extraction: prompt ${seconds(run.promptMs)} · decode ${run.decodeTokensPerSecond.toFixed(
    1,
  )} tok/s`;
}

/** The model's candidates that survived, as `key "value"`, or none. */
function extractionCandidatesLine(run: ExtractionRun): string {
  const entries = Object.entries(run.candidates);

  if (entries.length === 0) return "candidates: none";

  return `candidates: ${entries
    .map(([key, value]) => `${key} ${JSON.stringify(value)}`)
    .join(" · ")}`;
}

/** One reason per value the extractor dropped, or null when it dropped none. */
function extractionDroppedLine(run: ExtractionRun): string | null {
  if (run.rejected.length === 0) return null;

  return `dropped: ${run.rejected.map((drop) => `${drop.key} ${drop.reason}`).join(" · ")}`;
}

/** The model's raw answer verbatim, even when unreadable or absent. */
function extractionRawLine(run: ExtractionRun): string {
  return `raw: ${run.rawAnswer === "" ? "(none)" : run.rawAnswer}`;
}

/** The stage and sentence of a failed run, or null when it succeeded. */
function extractionErrorLine(run: ExtractionRun): string | null {
  return run.error === null ? null : `failed: ${run.error.stage} — ${run.error.message}`;
}

/** The settings the run used, not the ones the strip is currently set to. */
function settingsLine(settings: DictationSettings): string {
  const logprob = settings.minAvgLogprob === null ? "unset" : String(settings.minAvgLogprob);

  return `settings: drafts ${settings.drafts ? "on" : "off"} · slice ${
    settings.maxSliceSeconds
  }s · source ${settings.audioSource} · logprob ${logprob}`;
}

/** One diagnostics setting: its name, its current value, and the switch that flips it. */
function SettingRow({
  label,
  value,
  checked,
  onToggle,
}: {
  label: string;
  value: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <View className="flex-row items-center gap-2">
      <Text variant="monoSm" className="flex-1">
        {label}
      </Text>
      <Text variant="monoSm" className="text-muted-foreground">
        {value}
      </Text>
      <Switch
        accessibilityRole="switch"
        accessibilityLabel={label}
        checked={checked}
        onCheckedChange={onToggle}
      />
    </View>
  );
}

/**
 * Edit's flag-build diagnostics: a collapsible strip pinned under the header.
 * Collapsed, it is one mono line for the last Dictation; expanded, it shows
 * that run's times, counts, per-slice ends, raw final text, and the settings it
 * used, plus the extraction that just ran — its prompt time, decode rate, raw
 * answer, surviving candidates, every dropped value's reason, and a failed
 * run's stage. The strip keeps the last run and extraction in memory and
 * writes no file or database row. Its corpus section picks the A7 export
 * folder; once picked, later runs write their WAVs and manifest lines there.
 */
export function DiagnosticsStrip({
  state,
  send,
  benchmarkAvailable,
}: {
  state: DictationState;
  send: (event: DictationEvent) => void;
  benchmarkAvailable: boolean;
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

          <View className="border-border mt-1 gap-1 border-t pt-2">
            <Text testID="diagnostics-extraction" variant="monoSm">
              {state.lastExtraction
                ? extractionSummaryLine(state.lastExtraction)
                : "extraction: none"}
            </Text>

            {state.lastExtraction ? (
              <>
                <Text testID="diagnostics-extraction-raw" variant="monoSm">
                  {extractionRawLine(state.lastExtraction)}
                </Text>
                <Text testID="diagnostics-extraction-candidates" variant="monoSm">
                  {extractionCandidatesLine(state.lastExtraction)}
                </Text>
                {extractionDroppedLine(state.lastExtraction) ? (
                  <Text testID="diagnostics-extraction-dropped" variant="monoSm">
                    {extractionDroppedLine(state.lastExtraction)}
                  </Text>
                ) : null}
                {extractionErrorLine(state.lastExtraction) ? (
                  <Text testID="diagnostics-extraction-error" variant="monoSm">
                    {extractionErrorLine(state.lastExtraction)}
                  </Text>
                ) : null}
              </>
            ) : null}
          </View>

          <View className="border-border mt-1 gap-1 border-t pt-2">
            <SettingRow
              label="Drafts"
              value={state.settings.drafts ? "on" : "off"}
              checked={state.settings.drafts}
              onToggle={() => send({ type: "drafts-toggled" })}
            />
            <SettingRow
              label="Max slice"
              value={`${state.settings.maxSliceSeconds}s`}
              checked={state.settings.maxSliceSeconds === 30}
              onToggle={() => send({ type: "max-slice-toggled" })}
            />
            <SettingRow
              label="Audio source"
              value={String(state.settings.audioSource)}
              checked={state.settings.audioSource === 7}
              onToggle={() => send({ type: "audio-source-toggled" })}
            />
            <SettingRow
              label="Min avg logprob"
              value={state.settings.minAvgLogprob === null ? "unset" : "-0.8"}
              checked={state.settings.minAvgLogprob !== null}
              onToggle={() => send({ type: "min-avg-logprob-toggled" })}
            />
          </View>

          <View className="border-border mt-1 gap-2 border-t pt-2">
            <Button
              size="sm"
              variant="outline"
              accessibilityLabel="Pick corpus folder"
              disabled={state.corpusPicking}
              onPress={() => send({ type: "corpus-pick-pressed" })}
              className="self-start"
            >
              <Text variant="monoSm">
                {state.corpusPicking ? "Picking…" : "Pick corpus folder"}
              </Text>
            </Button>

            <Text testID="diagnostics-corpus" variant="monoSm" className="text-muted-foreground">
              {state.corpusFolder === null ? "corpus off" : `corpus: ${state.corpusFolder.name}`}
            </Text>

            {state.corpusFolder !== null ? (
              <View className="gap-1">
                <Text variant="monoSm">Expected text</Text>
                <Input
                  accessibilityLabel="Expected text"
                  placeholder="What you will say"
                  value={state.corpusExpectedText}
                  onChangeText={(text) => send({ type: "expected-text-changed", text })}
                  autoCapitalize="sentences"
                  autoCorrect={false}
                />
              </View>
            ) : null}

            {state.corpusError !== null ? (
              <Text testID="diagnostics-corpus-error" variant="monoSm">
                {state.corpusError}
              </Text>
            ) : null}
          </View>

          {benchmarkAvailable ? (
            <View className="border-border mt-1 gap-2 border-t pt-2">
              <Button
                size="sm"
                variant="outline"
                accessibilityLabel="Run benchmark"
                disabled={state.benchmarkRunning}
                onPress={() => send({ type: "benchmark-pressed" })}
                className="self-start"
              >
                <Text variant="monoSm">
                  {state.benchmarkRunning ? "Running…" : "Run benchmark"}
                </Text>
              </Button>

              {state.lastBenchmark !== null ? (
                <Text testID="diagnostics-benchmark" variant="monoSm">
                  {benchmarkLine(state.lastBenchmark)}
                </Text>
              ) : null}

              {state.benchmarkError !== null ? (
                <Text testID="diagnostics-benchmark-error" variant="monoSm">
                  {state.benchmarkError}
                </Text>
              ) : null}
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
