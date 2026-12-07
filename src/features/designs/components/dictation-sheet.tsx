import * as Haptics from "expo-haptics";
import { ChevronDown, Mic, RotateCcw, Square } from "lucide-react-native";
import { useRef, useState } from "react";
import {
  Pressable,
  ScrollView,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
} from "react-native";
import Animated, { FadeInDown, ReduceMotion, useReducedMotion } from "react-native-reanimated";
import { RECORDING_LIMIT_MS } from "@/features/speech";
import { Sheet, SheetBody, SheetFooter, type SheetRest } from "@/shared/components/sheet";
import { Button } from "@/shared/components/ui/button";
import { Icon } from "@/shared/components/ui/icon";
import { Progress } from "@/shared/components/ui/progress";
import { Text } from "@/shared/components/ui/text";
import { QUIET_MOTION_DURATION_MS } from "@/shared/lib/motion";
import {
  dictationFooter,
  dictationIsLive,
  dictationRemainingMs,
  dictationWaveformBeat,
  type DictationEvent,
  type DictationState,
} from "../lib/dictation-reducer";
import { DictationWaveform } from "./dictation-waveform";

/** bodySm's 20px leading is the line the four- and eight-line rules count. */
const BODY_LINE_HEIGHT = 20;
/** While live the body holds four lines. */
const LIVE_LINES = 4;
/** A settled paragraph grows to eight lines before it scrolls. */
const SETTLED_LINES = 8;

/** Each final's arrival: a fade and a short rise, inside the Quiet Turn. */
const FINAL_ARRIVAL = FadeInDown.duration(QUIET_MOTION_DURATION_MS)
  .withInitialValues({ transform: [{ translateY: 12 }] })
  .reduceMotion(ReduceMotion.System);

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
 * decision. Its strip is the index line — "Listening" with the Sage live
 * glyph, "Transcribing…", or "Heard" — with the run's countdown and draining
 * bar while a run is live, a chevron that only peeks, and a tap that expands
 * it. The body carries the finals so far and nothing else: an appending run's
 * new words continue beneath the kept text, every finalized slice in ink,
 * never a draft, four lines while live with a tail follow that a manual scroll
 * up suspends, and the Sage waveform holding the next sentence's slot while the
 * run is live. Each final arrives in a fade and a short rise; at settle the
 * whole post-speech text is ink, eight lines and the first word at settle, and
 * scrolls from that first word.
 *
 * The footer's composition is a selector over the phase: Stop alone while a
 * live run holds a final or kept text, Continue and Clear once the run has
 * settled, and nothing while the finals settle. The mic never returns at
 * settle; only the settled footer's Clear brings it back. The mic's tap and
 * the drag that catches the strip are the surface's only haptics; nothing here
 * fires one.
 */
export function DictationSheet({
  state,
  send,
}: {
  state: DictationState;
  send: (event: DictationEvent) => void;
}) {
  const { fontScale } = useWindowDimensions();
  const [stripHeight, setStripHeight] = useState(0);
  const live = dictationIsLive(state);
  const listening = state.phase === "listening";
  const settled = state.phase === "settled";
  const open = state.sheet !== "hidden";
  const full = state.sheet === "full";
  const remaining = dictationRemainingMs(state);
  const head =
    state.notice === "nothing-heard"
      ? "Nothing heard"
      : listening
        ? "Listening"
        : state.phase === "finalizing"
          ? "Transcribing…"
          : "Heard";
  const footer = dictationFooter(state);
  const beat = dictationWaveformBeat(state);
  const reduced = useReducedMotion();
  const scroll = useRef<ScrollViewInstance>(null);
  const following = useRef(true);

  /** The tail follow: the body sticks to its newest final until the Owner scrolls up. */
  function handleScroll(event: NativeSyntheticEvent<NativeScrollEvent>): void {
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;

    // The body counts as following while its bottom sits within two points of its end.
    following.current = contentOffset.y + layoutMeasurement.height >= contentSize.height - 2;
  }

  function handleContentSizeChange(): void {
    if (!following.current) return;

    scroll.current?.scrollToEnd({ animated: !reduced });
  }

  /** A measured strip is the plate's top gutter plus the header it holds. */
  function measureStrip(event: LayoutChangeEvent): void {
    setStripHeight(event.nativeEvent.layout.height + SHEET_BODY_GUTTER);
  }

  /**
   * The one gesture rest the wrapper reports. A drag that commits at the strip
   * catches the peek and answers with one light haptic; expanding is silent.
   * The chevron and the strip's tap move the detent programmatically, and the host's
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
              {listening ? (
                <Icon
                  as={Mic}
                  testID="dictation-live-glyph"
                  aria-hidden
                  className="text-secondary size-3.5"
                />
              ) : null}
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
                <Icon
                  as={ChevronDown}
                  testID="dictation-chevron"
                  className="text-muted-foreground size-4"
                />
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
          footer === "none" ? undefined : (
            <SheetFooter>
              {footer === "stop" ? (
                <Button size="sm" onPress={() => send({ type: "stop-pressed" })}>
                  <Icon as={Square} className="size-4" />
                  <Text>Stop</Text>
                </Button>
              ) : (
                <>
                  <Button size="sm" onPress={() => send({ type: "start-pressed" })}>
                    <Icon as={Mic} className="size-4" />
                    <Text>Continue</Text>
                  </Button>
                  <Button size="sm" variant="ghost" onPress={() => send({ type: "clear-pressed" })}>
                    <Icon as={RotateCcw} className="size-4" />
                    <Text>Clear</Text>
                  </Button>
                </>
              )}
            </SheetFooter>
          )
        }
      >
        <View testID="dictation-body" pointerEvents="auto">
          {settled ? (
            <ScrollView
              key="settled"
              testID="dictation-scroll"
              contentOffset={{ x: 0, y: 0 }}
              style={{ maxHeight: BODY_LINE_HEIGHT * SETTLED_LINES * fontScale }}
            >
              <Text variant="bodySm">{state.keptText}</Text>
            </ScrollView>
          ) : (
            <ScrollView
              key="live"
              ref={scroll}
              testID="dictation-scroll"
              onScroll={handleScroll}
              onContentSizeChange={handleContentSizeChange}
              scrollEventThrottle={16}
              style={{ maxHeight: BODY_LINE_HEIGHT * LIVE_LINES * fontScale }}
            >
              <View testID="dictation-lines" className="gap-1">
                {state.keptText ? (
                  <Text variant="bodySm" className="text-foreground">
                    {state.keptText}
                  </Text>
                ) : null}
                {state.slices.map((slice) => (
                  <Animated.View
                    key={slice.sliceIndex}
                    testID="dictation-final"
                    entering={FINAL_ARRIVAL}
                  >
                    <Text variant="bodySm" className="text-foreground">
                      {slice.text}
                    </Text>
                  </Animated.View>
                ))}
                {beat === null ? null : (
                  <DictationWaveform key={`${state.slices.length}:${beat}`} />
                )}
              </View>
            </ScrollView>
          )}
        </View>
      </SheetBody>
    </Sheet>
  );
}
