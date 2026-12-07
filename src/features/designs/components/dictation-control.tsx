import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import { Mic } from "lucide-react-native";
import { type ComponentRef, type RefObject } from "react";
import { Pressable, View } from "react-native";
import Animated, {
  css,
  FadeOut,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { Icon } from "@/shared/components/ui/icon";
import { Text } from "@/shared/components/ui/text";
import { usePressFeedback } from "@/shared/hooks/use-press-feedback";
import { QUIET_ARRIVAL, QUIET_MOTION_DURATION_MS } from "@/shared/lib/motion";
import { cn } from "@/shared/lib/utils";
import { dictationCaption, type DictationState } from "../lib/dictation-reducer";

/** The caption hangs under the circle without widening the 56px target. */
const CAPTION_WIDTH = 112;
const CIRCLE_SIZE = 56;

/**
 * The press's one overshoot: the circle lifts a hair past its rest size and the
 * spring carries it back through rest once. The 120ms is perceptual — the
 * spring's actual time is 1.5× — so the whole bounce still lands inside the
 * Quiet Turn. This is the world's recorded exception, not a new grammar.
 */
const BOUNCE_SCALE = 1.06;
const BOUNCE_MOTION_MS = 120;
const BOUNCE_DAMPING_RATIO = 0.6;

/**
 * The microphone's one announcement, on a 1.2s loop. One ring only, so the
 * control never pulses.
 */
const WAVE_MOTION_MS = 1_200;
const WAVE_BASE_OPACITY = 0.45;
const WAVE_END_SCALE = 1.55;

/**
 * The one keyframes rule the control owns: a Sage ring leaves the 56px circle
 * and fades before it has travelled far — quiet, not an announcement. It is
 * declared at module scope so the loop registers one rule rather than one per
 * render.
 */
const WAVE = css.keyframes({
  from: { transform: [{ scale: 1 }], opacity: WAVE_BASE_OPACITY },
  to: { transform: [{ scale: WAVE_END_SCALE }], opacity: 0 },
});

/** The anchor's gap above the safe-area line, shared with the screen. */
export const DICTATION_ANCHOR_GAP = 24;

/**
 * The backdrop patch is light falling off the circle, never a card (the
 * Flat-Archive Rule): a blurred disc wider than the circle with an Ink veil
 * over it, so its edge dissolves instead of drawing a frame.
 */
export const DICTATION_PATCH_SIZE = 128;
/** Centred on the 56px circle: (56 − 128) / 2. */
export const DICTATION_PATCH_LEFT = -36;
/** Its bottom sits 40 below the circle's, leaving 32 of the patch above it. */
export const DICTATION_PATCH_BOTTOM = -40;

/**
 * The form's clearance: the patch's top reaches 24 (the anchor's gap) + 56
 * (the circle) + 32 (the patch above the circle) = 112 above the safe-area
 * line, plus a field's 16px gap, so no field's text sits under the fall-off.
 */
export const DICTATION_SCROLL_CLEARANCE = 128;

/** The patch's exit: the fall-off leaves the way it arrived, inside the Quiet Turn. */
const BACKDROP_EXIT = FadeOut.duration(QUIET_MOTION_DURATION_MS).reduceMotion(ReduceMotion.System);

/**
 * The Design Edit screen's floating microphone: the Library FAB's 56px twin.
 * Deep Wood at rest, Sage while the microphone is open, and half-strength
 * while the feature is unavailable or the finals settle. It is the stop control
 * while listening, so the way to stop never disappears. The caption is the
 * same state in the calm voice; no caption takes an error colour.
 *
 * Its press answers on press-in with the shared press beat — the 0.98 dip under
 * the chosen row's ink veil — one light haptic, and one small overshoot, all
 * unchanged. While the microphone opens or listens with no text yet, one Sage
 * ring leaves the circle and fades, and a soft Ink-and-blur patch falls off
 * beneath it. The patch is inert and reads as light, never as a card; reduced
 * motion keeps every tonal change, the patch included, and drops the dip, the
 * overshoot, and the ring.
 */
export function DictationControl({
  state,
  onPress,
  blurTarget,
}: {
  state: DictationState;
  onPress: () => void;
  /** What the patch's blur reads: the form beneath the control. */
  blurTarget: RefObject<ComponentRef<typeof View> | null>;
}) {
  const press = usePressFeedback();
  const reduced = press.reduced;
  const listening = state.phase === "listening";
  const unavailable = state.phase === "unavailable";
  const settling = state.phase === "finalizing";
  const caption = dictationCaption(state);
  const bounce = useSharedValue(1);

  // The mic renders only before the first text: no final and no kept text, so
  // the sheet is hidden and these waves are the whole live indication. A hidden
  // sheet is exactly that pre-text window; once a final hands the run to the
  // sheet the mic is gone, and at settled only Clear brings it back.
  const showingWaves =
    !reduced &&
    state.sheet === "hidden" &&
    (state.phase === "activating" || (listening && state.slices.length === 0));

  // The veil is tonal, so reduced motion keeps it. It belongs to the
  // microphone's first moments only: while it opens, or listens with no text.
  const showingBackdrop = state.phase === "activating" || (listening && state.slices.length === 0);

  // Reduced motion declares no bounce at all: the style carries no transform
  // and the shared value is never moved.
  const bounceStyle = useAnimatedStyle(() =>
    reduced ? {} : { transform: [{ scale: bounce.get() }] },
  );

  /**
   * The press's whole answer arrives on press-in: the light haptic in this
   * frame, the shared dip and wash starting, and the circle's one overshoot.
   * The haptic is the same one per press even when reduced motion drops the
   * bounce.
   */
  function handlePressIn(): void {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    press.onPressIn();

    if (reduced) return;

    bounce.set(BOUNCE_SCALE);
    bounce.set(
      withSpring(1, {
        duration: BOUNCE_MOTION_MS,
        dampingRatio: BOUNCE_DAMPING_RATIO,
      }),
    );
  }

  return (
    <View className="h-14 w-14 self-center">
      {/* The patch is light falling off the circle, not a card: a blurred disc
          wider than the target under an Ink veil. It takes no touches. */}
      {showingBackdrop ? (
        <Animated.View
          testID="dictation-backdrop"
          pointerEvents="none"
          entering={QUIET_ARRIVAL}
          exiting={BACKDROP_EXIT}
          className="absolute overflow-hidden rounded-full"
          style={{
            left: DICTATION_PATCH_LEFT,
            bottom: DICTATION_PATCH_BOTTOM,
            width: DICTATION_PATCH_SIZE,
            height: DICTATION_PATCH_SIZE,
          }}
        >
          <BlurView
            intensity={30}
            tint="default"
            blurMethod="dimezisBlurViewSdk31Plus"
            blurTarget={blurTarget}
            style={{ flex: 1 }}
          />
          <View className="bg-foreground/5 absolute inset-0" />
        </Animated.View>
      ) : null}

      {showingWaves ? (
        <View testID="dictation-waves" pointerEvents="none" className="absolute inset-0">
          <Animated.View
            testID="dictation-wave"
            className="border-secondary absolute inset-0 rounded-full border-2 opacity-0"
            style={{
              animationName: WAVE,
              animationDuration: `${WAVE_MOTION_MS}ms`,
              animationIterationCount: "infinite",
              // The ring answers at the circle and eases into its edge,
              // the world's one curve for an arrival.
              animationTimingFunction: "ease-out",
            }}
          />
        </View>
      ) : null}

      <Pressable
        testID="dictation-control"
        accessibilityRole="button"
        accessibilityLabel={caption}
        hitSlop={4}
        onPressIn={handlePressIn}
        onPressOut={press.onPressOut}
        onPress={onPress}
        className="h-14 w-14 items-center justify-center rounded-full"
      >
        <Animated.View
          testID="dictation-dip"
          style={press.dip}
          className="h-14 w-14 items-center justify-center rounded-full"
        >
          <Animated.View
            testID="dictation-bounce"
            style={bounceStyle}
            className={cn(
              "h-14 w-14 items-center justify-center rounded-full",
              listening
                ? "bg-secondary"
                : unavailable || settling
                  ? "bg-selection/50"
                  : "bg-selection",
            )}
          >
            {/* The filled circle takes the chosen row's ink veil, not the paper
                row's Kraft wash, so the glyph keeps its contrast while held. */}
            <Animated.View
              testID="dictation-wash"
              pointerEvents="none"
              style={press.wash}
              className="bg-foreground/10 absolute inset-0 rounded-full"
            />
            <Icon
              as={Mic}
              className={cn(
                "size-6",
                listening ? "text-secondary-foreground" : "text-selection-foreground",
              )}
            />
          </Animated.View>
        </Animated.View>
      </Pressable>

      <Text
        variant="labelSm"
        className="text-muted-foreground text-center"
        style={{
          position: "absolute",
          top: CIRCLE_SIZE + 4,
          left: -CAPTION_WIDTH / 2 + CIRCLE_SIZE / 2,
          width: CAPTION_WIDTH,
        }}
      >
        {caption}
      </Text>
    </View>
  );
}
