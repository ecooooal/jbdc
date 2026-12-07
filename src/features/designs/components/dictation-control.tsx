import * as Haptics from "expo-haptics";
import { Mic } from "lucide-react-native";
import { Pressable, View } from "react-native";
import Animated, {
  css,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { Icon } from "@/shared/components/ui/icon";
import { Text } from "@/shared/components/ui/text";
import { usePressFeedback } from "@/shared/hooks/use-press-feedback";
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
 * The rings while the microphone is the whole show: one expansion lasts 1.2s,
 * and each of the three starts 400ms after the one before, so the loop never
 * has more than three in flight. A ring waits at the circle's own edge until
 * its delay ends, which the zero base opacity keeps unpainted.
 */
const WAVE_MOTION_MS = 1_200;
const WAVE_STAGGER_MS = 400;
const WAVE_DELAYS = [0, WAVE_STAGGER_MS, WAVE_STAGGER_MS * 2] as const;

/**
 * The one keyframes rule the control owns: a Sage ring leaves the 56px circle,
 * grows to twice its size, and fades to nothing at its edge. It is declared at
 * module scope so the loop registers one rule rather than one per render.
 */
const WAVE = css.keyframes({
  from: { transform: [{ scale: 1 }], opacity: 0.7 },
  to: { transform: [{ scale: 2 }], opacity: 0 },
});

/**
 * The Design Edit screen's floating microphone: the Library FAB's 56px twin.
 * Deep Wood at rest, Sage while the microphone is open, and half-strength
 * while the feature is unavailable or the finals settle. It is the stop control
 * while listening, so the way to stop never disappears. The caption is the
 * same state in the calm voice; no caption takes an error colour.
 *
 * Its press answers on press-in with the shared press beat — the 0.98 dip under
 * the chosen row's ink veil — one light haptic, and one small overshoot; while the
 * microphone opens or listens with no text yet and no sheet rests over it, up
 * to three Sage rings leave the circle and fade. The bounce and the rings run
 * on the UI thread over shared values; reduced motion keeps the wash and the
 * fills and drops the dip, the overshoot, and the rings.
 */
export function DictationControl({
  state,
  onPress,
}: {
  state: DictationState;
  onPress: () => void;
}) {
  const press = usePressFeedback();
  const reduced = press.reduced;
  const listening = state.phase === "listening";
  const unavailable = state.phase === "unavailable";
  const settling = state.phase === "finalizing";
  const caption = dictationCaption(state);
  const bounce = useSharedValue(1);

  // A peeked sheet means the mic is not the whole show: the Sage fill alone
  // carries the live state while an append run rests under the strip.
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
    <View className="h-14 w-14 self-center">
      {showingWaves ? (
        <View testID="dictation-waves" pointerEvents="none" className="absolute inset-0">
          {WAVE_DELAYS.map((delay) => (
            <Animated.View
              key={delay}
              className="border-secondary absolute inset-0 rounded-full border-2 opacity-0"
              style={{
                animationName: WAVE,
                animationDuration: `${WAVE_MOTION_MS}ms`,
                animationDelay: `${delay}ms`,
                animationIterationCount: "infinite",
                // The ring answers at the circle and eases into its edge,
                // the world's one curve for an arrival.
                animationTimingFunction: "ease-out",
              }}
            />
          ))}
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
