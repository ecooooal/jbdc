import * as Haptics from "expo-haptics";
import { ChevronDown, ChevronUp, Mic, RotateCcw, Square } from "lucide-react-native";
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
import { Sheet, SheetBody, SheetFooter, type SheetRest } from "@/shared/components/sheet";
import { Button } from "@/shared/components/ui/button";
import { Icon } from "@/shared/components/ui/icon";
import { Text } from "@/shared/components/ui/text";
import { QUIET_MOTION_DURATION_MS } from "@/shared/lib/motion";
import {
  dictationFooter,
  dictationRemainingMs,
  type DictationEvent,
  type DictationState,
} from "../lib/dictation-reducer";
import { DictationDrafting } from "./dictation-drafting";
import { DictationProgress } from "./dictation-progress";

/**
 * The card's body is two fifths of the screen's height from the opening tap
 * until Clear, so no final and no settle moves the card.
 */
const CARD_HEIGHT_RATIO = 0.4;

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

/**
 * The dictation sheet: the recording's home on Edit's flag build. It is hosted
 * by the shared wrapper's inline peek host, because a recording is chrome over
 * the Owner's own screen, never a modal decision. The microphone's tap opens it
 * at its full detent for the whole run: its strip is one line — "Listening"
 * with the Sage mic glyph while the run is open, "Transcribing…", or "Heard" —
 * and, on Listening, the run's remaining time as a waveform meter on that same
 * line between the word and the chevron: thirty Sanded Wood stations, arriving
 * with the word and draining from the right inside the Quiet Turn, no number.
 * The strip is one toggle, and its chevron points the way it goes — up to
 * expand a peek, down to peek a full sheet. Its target borrows the empty body
 * gutter above it, so a finger-sized slop costs no layout. The body is two
 * fifths of the screen's height from the tap until Clear, so nothing a final
 * does moves the card, and it carries the finals and, while the open slice
 * drafts, the drafting mark: an appending run's new words continue beneath the
 * kept text, every finalized slice in ink, never a draft's words, with a tail
 * follow that a manual scroll up suspends. Each final arrives in a fade and a
 * short rise; at settle the whole post-speech text is ink from its first word,
 * in the same height, which scrolls once it outgrows it.
 *
 * The footer's composition is a selector over the phase: Stop alone for the
 * whole live run, Continue and Clear once the run has settled, and nothing
 * while the finals settle. The mic never returns at settle; only the settled
 * footer's Clear brings it back. The mic's tap and the drag that catches the
 * strip are the surface's only haptics; nothing here fires one.
 */
export function DictationSheet({
  state,
  send,
}: {
  state: DictationState;
  send: (event: DictationEvent) => void;
}) {
  const { height } = useWindowDimensions();
  const cardHeight = Math.round(height * CARD_HEIGHT_RATIO);
  const [stripHeight, setStripHeight] = useState(0);
  const listening = state.phase === "listening";
  const settled = state.phase === "settled";
  const open = state.sheet !== "hidden";
  const full = state.sheet === "full";
  const remaining = dictationRemainingMs(state);
  // The strip's one Listening frame: the tap's opening and the engine's live
  // run; the Sage glyph rides the same frames as the word.
  const sayingListening = listening || state.phase === "activating";
  const head =
    state.notice === "nothing-heard"
      ? "Nothing heard"
      : sayingListening
        ? "Listening"
        : state.phase === "finalizing"
          ? "Transcribing…"
          : "Heard";
  const footer = dictationFooter(state);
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
        style={{ height: cardHeight }}
        header={
          <Pressable
            testID="dictation-strip"
            accessibilityRole="button"
            accessibilityLabel={full ? "Peek dictation" : "Expand dictation"}
            hitSlop={{ top: 8, bottom: 8 }}
            onPress={() => send({ type: full ? "sheet-peeked" : "sheet-expanded" })}
            onLayout={measureStrip}
            className="gap-2 pb-2"
          >
            <View className="flex-row items-center gap-2">
              {sayingListening ? (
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
              {sayingListening ? (
                <DictationProgress remainingMs={remaining} />
              ) : (
                <View className="flex-1" />
              )}
              <Icon
                as={full ? ChevronDown : ChevronUp}
                testID="dictation-chevron"
                aria-hidden
                className="text-muted-foreground size-4"
              />
            </View>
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
        <View testID="dictation-body" pointerEvents="auto" className="flex-1">
          {settled ? (
            <ScrollView
              key="settled"
              testID="dictation-scroll"
              contentOffset={{ x: 0, y: 0 }}
              style={{ flex: 1 }}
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
              style={{ flex: 1 }}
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
                {state.drafting ? <DictationDrafting /> : null}
              </View>
            </ScrollView>
          )}
        </View>
      </SheetBody>
    </Sheet>
  );
}
