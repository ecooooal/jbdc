import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import { Mic } from "lucide-react-native";
import { type ComponentRef, type RefObject } from "react";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  css,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { Icon } from "@/shared/components/ui/icon";
import { Text } from "@/shared/components/ui/text";
import { usePressFeedback } from "@/shared/hooks/use-press-feedback";
import { EASE_OUT_CSS } from "@/shared/lib/motion";
import { cn } from "@/shared/lib/utils";
import { dictationCaption, type DictationState } from "../lib/dictation-reducer";

const CIRCLE_SIZE = 56;

/**
 * The dock: a 40px ledge of blurred paper with the circle peeking 28px out of
 * its top edge, its centre on the Thread Line. The bar below the line is the
 * only paper; the circle above it is the only control.
 */
const BAR_HEIGHT = 40;
const PEEK = 28;
// The capsule clears the circle's top edge by one gap of the world's own.
const CAPTION_GAP = 16;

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
// The ring lands inside the bar's 12px shoulder: 1.4 × 56 extends 11.2, so a
// pulse never crosses the Thread Line.
const WAVE_END_SCALE = 1.4;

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

/**
 * The form's clearance: the circle peeks 28 above a 40px bar, so the dock tops
 * out 68 above the safe-area line; a field's 16px gap sits above that.
 */
export const DICTATION_SCROLL_CLEARANCE = 84;

/**
 * The Design Edit screen's dictation dock: a 40px full-bleed ledge of blurred
 * paper at the screen's bottom with the Library FAB's 56px twin peeking out of
 * its top edge, centred on the Thread Line. Its background is the form's own
 * blur under an 80% Unbleached Paper veil — square, edge to edge, no shadow —
 * and it absorbs touches, so the form behind it can never be hit through the
 * bar. Deep Wood at rest, Sage while the microphone is open, and half-strength
 * while the feature is unavailable or the finals settle. It is the stop control
 * while listening, so the way to stop never disappears. The state caption rides
 * above the dock only when it has words, in a full-round Unbleached Paper
 * capsule with one Thread Line edge that absorbs touches; the resting dock is
 * the mic alone. No caption takes an error colour.
 *
 * Its press answers on press-in with the shared press beat — the 0.98 dip under
 * the chosen row's ink veil — one light haptic, and one small overshoot, all
 * unchanged. While the microphone opens or listens with no text yet, one Sage
 * ring leaves the circle and fades, and the bar does not clip it. Reduced
 * motion keeps every tonal change, the blur and veil included, and drops the
 * dip, the overshoot, and the ring.
 */
export function DictationControl({
  state,
  onPress,
  blurTarget,
}: {
  state: DictationState;
  onPress: () => void;
  /** What the bar's blur reads: the form beneath the footer. */
  blurTarget: RefObject<ComponentRef<typeof View> | null>;
}) {
  const insets = useSafeAreaInsets();
  const press = usePressFeedback();
  const reduced = press.reduced;
  const listening = state.phase === "listening";
  const unavailable = state.phase === "unavailable";
  const settling = state.phase === "finalizing";
  const caption = dictationCaption(state);
  // The two unavailable captions are doors; the hint names the destination.
  const hint =
    state.phase === "unavailable"
      ? state.readiness === "missing"
        ? "Opens the Voice Feature screen"
        : "Opens the microphone settings"
      : undefined;
  // The resting dock is the mic alone; the caption only speaks when the state
  // has words beyond the resting invitation.
  const showCaption = state.phase !== "idle" || state.notice !== null;
  const bounce = useSharedValue(1);

  // The mic renders only before the first text: no final and no kept text, so
  // the sheet is hidden and these waves are the whole live indication. A hidden
  // sheet is exactly that pre-text window; once a final hands the run to the
  // sheet the mic is gone, and at settled only Clear brings it back.
  const showingWaves =
    !reduced &&
    state.sheet === "hidden" &&
    (state.phase === "activating" || (listening && state.slices.length === 0));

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
    <View pointerEvents="box-none" className="w-full">
      {showCaption ? (
        <View
          pointerEvents="box-none"
          className="absolute inset-x-0 items-center px-6"
          style={{ bottom: insets.bottom + BAR_HEIGHT + PEEK + CAPTION_GAP }}
        >
          <View className="bg-card border-border max-w-full rounded-full border px-3 py-1">
            <Text
              variant="labelSm"
              className="text-muted-foreground text-center"
              accessibilityElementsHidden
              importantForAccessibility="no"
            >
              {caption}
            </Text>
          </View>
        </View>
      ) : null}

      {/* The dock: a full-bleed ledge of the form's own blur under an
          Unbleached Paper veil, with one top Thread Line at the circle's centre.
          It absorbs touches, so the form behind it can never be hit through the
          bar; the circle above the line is the only control. */}
      <View
        testID="dictation-backdrop"
        pointerEvents="auto"
        className="absolute inset-x-0 bottom-0 overflow-hidden"
        style={{ height: insets.bottom + BAR_HEIGHT }}
      >
        <BlurView
          intensity={30}
          tint="default"
          blurMethod="dimezisBlurViewSdk31Plus"
          blurTarget={blurTarget}
          style={{ flex: 1 }}
        />
        <View pointerEvents="none" className="bg-card/80 absolute inset-0" />
        <View pointerEvents="none" className="bg-border absolute inset-x-0 top-0 h-hairline" />
      </View>

      <View
        pointerEvents="box-none"
        className="w-full items-center"
        style={{ height: insets.bottom + BAR_HEIGHT + PEEK }}
      >
        <View pointerEvents="box-none" style={{ width: CIRCLE_SIZE, height: CIRCLE_SIZE }}>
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
                  animationTimingFunction: EASE_OUT_CSS,
                }}
              />
            </View>
          ) : null}

          <Pressable
            testID="dictation-control"
            accessibilityRole="button"
            accessibilityLabel={caption}
            accessibilityHint={hint}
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
                {/* The filled circle takes the chosen row's ink veil, not the
                    paper row's Kraft wash, so the glyph keeps its contrast
                    while held. */}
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
        </View>
      </View>
    </View>
  );
}
