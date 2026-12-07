import * as Haptics from "expo-haptics";
import { Check, RotateCcw, X } from "lucide-react-native";
import { useState } from "react";
import {
  Pressable,
  ScrollView,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
} from "react-native";
import Animated from "react-native-reanimated";
import { RECORDING_LIMIT_MS } from "@/features/speech";
import { Sheet, SheetBody, SheetFooter, type SheetRest } from "@/shared/components/sheet";
import { Button } from "@/shared/components/ui/button";
import { Icon } from "@/shared/components/ui/icon";
import { Progress } from "@/shared/components/ui/progress";
import { Text } from "@/shared/components/ui/text";
import { EASE_OUT_CSS, STATE_MOTION_DURATION_MS } from "@/shared/lib/motion";
import { cn } from "@/shared/lib/utils";
import {
  dictationIsLive,
  dictationRemainingMs,
  type DictationEvent,
  type DictationState,
} from "../lib/dictation-reducer";

/** bodySm's 20px leading is the line the four- and eight-line rules count. */
const BODY_LINE_HEIGHT = 20;
/** While live the body holds four lines. */
const LIVE_LINES = 4;
/** A settled paragraph grows to eight lines before it scrolls. */
const SETTLED_LINES = 8;

/**
 * `SheetBody`'s p-6 gutter is the plate's inset above the header. The peek
 * detent is the card's height at the strip, so it carries that inset plus the
 * measured header and nothing below it.
 */
const SHEET_BODY_GUTTER = 24;

/** The strip's countdown: always minute 0, seconds ceiled and padded. */
function formatCountdown(ms: number): string {
  return `0:${String(Math.ceil(ms / 1_000)).padStart(2, "0")}`;
}

/**
 * The dictation sheet: the recording's home on Edit's flag build. It replaces
 * the old paper band and is hosted by the shared wrapper's inline peek host,
 * because a recording is chrome over the Owner's own screen, never a modal
 * decision. Its strip is the index line — "Listening", "Transcribing…", or
 * "Heard" — with the run's countdown and draining bar while a run is live, a
 * ghost ✕ that only peeks, and a tap that expands it. The body carries the
 * whole text so far: an appending run's new words continue beneath the kept
 * text, every earlier final in ink and the open draft muted. The footer owns
 * the two endings: Keep while a live run holds text, sending the same
 * `stop-pressed` fact as the mic's tap, and Clear, the card's one closing door,
 * which never stops a live run and answers only once the run has settled. The
 * mic's tap and the drag that catches the strip are the surface's only haptics;
 * nothing here fires one.
 */
export function DictationSheet({
  state,
  send,
  onStripHeight,
}: {
  state: DictationState;
  send: (event: DictationEvent) => void;
  /** The measured strip, so the screen can park the mic above a peeked card. */
  onStripHeight: (height: number) => void;
}) {
  const { fontScale } = useWindowDimensions();
  const [stripHeight, setStripHeight] = useState(0);
  const live = dictationIsLive(state);
  const listening = state.phase === "listening";
  const settled = state.phase === "settled";
  const open = state.sheet !== "hidden";
  const full = state.sheet === "full";
  const remaining = dictationRemainingMs(state);
  const head = listening ? "Listening" : state.phase === "finalizing" ? "Transcribing…" : "Heard";
  const keepShown = listening && state.slices.length > 0;

  /** A measured strip is the plate's top gutter plus the header it holds. */
  function measureStrip(event: LayoutChangeEvent): void {
    const measured = event.nativeEvent.layout.height + SHEET_BODY_GUTTER;

    setStripHeight(measured);
    onStripHeight(measured);
  }

  /**
   * The one gesture rest the wrapper reports. A drag that commits at the strip
   * catches the peek and answers with one light haptic; expanding is silent.
   * The ✕ and the strip's tap move the detent programmatically, and the host's
   * `onIndexChange` fires only for a user-driven snap, so neither double-fires
   * through this path.
   */
  function restAt(rest: SheetRest): void {
    if (rest === "peek") {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      send({ type: "sheet-peeked" });
      return;
    }

    send({ type: "sheet-expanded" });
  }

  /**
   * The wrapper's required close seam. The inline host never asks — it has no
   * scrim, no Back, no screen-reader dismiss — so Clear is the card's one
   * closing door and no stray gesture can end a recording.
   */
  function clearDictation(): void {
    send({ type: "clear-pressed" });
  }

  return (
    <Sheet
      open={open}
      onClose={clearDictation}
      peek={{ height: stripHeight, rest: full ? "full" : "peek", onRestChange: restAt }}
    >
      <SheetBody
        testID="dictation-sheet"
        header={
          <Pressable
            testID="dictation-strip"
            accessibilityRole={full ? undefined : "button"}
            accessibilityLabel={full ? undefined : "Expand dictation"}
            disabled={full}
            onPress={() => send({ type: "sheet-expanded" })}
            onLayout={measureStrip}
            className="gap-2 pb-2"
          >
            <View className="flex-row items-center gap-2">
              <Text variant="labelSm" className="text-muted-foreground">
                {head}
              </Text>
              {live ? (
                <Text variant="monoSm" className="text-muted-foreground">
                  {formatCountdown(remaining)}
                </Text>
              ) : null}
              <View className="flex-1" />
              <Pressable
                testID="dictation-peek"
                accessibilityRole="button"
                accessibilityLabel="Peek dictation"
                hitSlop={14}
                onPress={() => send({ type: "sheet-peeked" })}
              >
                <Icon as={X} className="text-muted-foreground size-4" />
              </Pressable>
            </View>
            {live ? (
              <Progress
                value={(remaining / RECORDING_LIMIT_MS) * 100}
                accessible={false}
                role={undefined}
              />
            ) : null}
          </Pressable>
        }
        footer={
          <SheetFooter>
            {keepShown ? (
              <Button size="sm" onPress={() => send({ type: "stop-pressed" })}>
                <Icon as={Check} className="size-4" />
                <Text>Keep</Text>
              </Button>
            ) : null}
            <Button size="sm" variant="ghost" onPress={() => send({ type: "clear-pressed" })}>
              <Icon as={RotateCcw} className="size-4" />
              <Text>Clear</Text>
            </Button>
          </SheetFooter>
        }
      >
        <View testID="dictation-body" pointerEvents={live ? "none" : "auto"}>
          {settled ? (
            <ScrollView
              testID="dictation-scroll"
              contentOffset={{ x: 0, y: 0 }}
              style={{ maxHeight: BODY_LINE_HEIGHT * SETTLED_LINES * fontScale }}
            >
              <Text variant="bodySm">{state.keptText}</Text>
            </ScrollView>
          ) : (
            <Text variant="bodySm" numberOfLines={LIVE_LINES} testID="dictation-lines">
              {state.keptText ? `${state.keptText} ` : null}
              {state.slices.map((slice, index) => (
                <Animated.Text
                  key={slice.sliceIndex}
                  className={cn(slice.final ? "text-foreground" : "text-muted-foreground")}
                  style={{
                    transitionProperty: "color",
                    transitionDuration: `${STATE_MOTION_DURATION_MS}ms`,
                    transitionTimingFunction: EASE_OUT_CSS,
                  }}
                >
                  {slice.text}
                  {index === state.slices.length - 1 ? "" : " "}
                </Animated.Text>
              ))}
            </Text>
          )}
        </View>
      </SheetBody>
    </Sheet>
  );
}
