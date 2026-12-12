import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import { Mic } from "lucide-react-native";
import { type ComponentRef, type RefObject } from "react";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  FadeIn,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { Icon } from "@/shared/components/ui/icon";
import { Text } from "@/shared/components/ui/text";
import { usePressFeedback } from "@/shared/hooks/use-press-feedback";
import { EASE_OUT, QUIET_MOTION_DURATION_MS } from "@/shared/lib/motion";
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
 * The dock's arrival: one fade with a rise of one peek — the circle starts under
 * the screen's own edge — inside the Quiet Turn, held one quiet beat at its
 * initial values so it starts as the surface that was leaving clears, never
 * under it. Reduced motion keeps the fade and drops the rise.
 */
const DOCK_ARRIVAL = FadeInDown.duration(QUIET_MOTION_DURATION_MS)
  .easing(EASE_OUT)
  .withInitialValues({ transform: [{ translateY: PEEK }] })
  .delay(QUIET_MOTION_DURATION_MS);

/** Reduced motion keeps the arrival's fade and drops the rise. */
const DOCK_ARRIVAL_REDUCED = FadeIn.duration(QUIET_MOTION_DURATION_MS)
  .easing(EASE_OUT)
  .delay(QUIET_MOTION_DURATION_MS);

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
 * bar. Deep Wood at rest, and half-strength while the feature is unavailable.
 * The tap only ever opens a run: the sheet rises full from the same press, so
 * the control carries no listening state, no ring, and no waveform; the sheet's
 * waveform meter is the whole live indication. The state caption
 * rides above the dock only when it has words, in a full-round Unbleached Paper
 * capsule with one Thread Line edge that absorbs touches; the resting dock is
 * the mic alone. No caption takes an error colour.
 *
 * Its press answers on press-in with the shared press beat — the 0.98 dip under
 * the chosen row's ink veil — one light haptic, and one small overshoot, all
 * unchanged. The dock arrives in the Quiet Turn on one fade with a rise of one
 * peek, held one quiet beat so it starts as the surface that was leaving
 * clears — the first seed, a closing sheet, the keyboard leaving — rather than
 * being spent under it, and every mount brings it up from the bottom rather
 * than blinking it in. Reduced motion keeps every tonal change, the blur and
 * veil included, and the arrival's fade; it drops the dip, the overshoot, and
 * the rise.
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
  const unavailable = state.phase === "unavailable";
  const caption = dictationCaption(state);
  // The two unavailable captions are doors; the hint names the destination.
  const hint =
    state.phase === "unavailable"
      ? state.readiness === "missing"
        ? "Opens the Voice Feature screen"
        : "Opens the microphone settings"
      : undefined;
  // The resting dock is the mic alone; the caption only speaks when the state
  // has words beyond the resting invitation. Listening has none: the control is
  // gone and the sheet's own strip speaks.
  const showCaption = caption !== null && (state.phase !== "idle" || state.notice !== null);
  const bounce = useSharedValue(1);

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
    <Animated.View
      testID="dictation-dock"
      collapsable={false}
      pointerEvents="box-none"
      entering={reduced ? DOCK_ARRIVAL_REDUCED : DOCK_ARRIVAL}
      className="w-full"
    >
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
          <Pressable
            testID="dictation-control"
            accessibilityRole="button"
            accessibilityLabel={caption ?? "Edit with voice"}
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
                  unavailable ? "bg-selection/50" : "bg-selection",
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
                <Icon as={Mic} className="size-6 text-selection-foreground" />
              </Animated.View>
            </Animated.View>
          </Pressable>
        </View>
      </View>
    </Animated.View>
  );
}
