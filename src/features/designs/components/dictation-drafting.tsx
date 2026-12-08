import { Spool } from "lucide-react-native";
import { View } from "react-native";
import Animated, {
  css,
  FadeInDown,
  FadeOut,
  ReduceMotion,
  useReducedMotion,
} from "react-native-reanimated";
import { Icon } from "@/shared/components/ui/icon";
import { Text } from "@/shared/components/ui/text";
import { EXIT_MOTION_DURATION_MS, QUIET_MOTION_DURATION_MS } from "@/shared/lib/motion";

/**
 * The thread's one period: a six-point dash and its six-point gap. The loop
 * travels exactly one period, so its restart has no seam.
 */
const THREAD_CYCLE = 12;
const THREAD_MOTION_MS = 600;

/** The thread feeds toward the word: one period, rightward, forever. */
const FEED = css.keyframes({
  from: { transform: [{ translateX: -THREAD_CYCLE }] },
  to: { transform: [{ translateX: 0 }] },
});

/** More dashes than the widest thread area on a phone, so the clipped row never shows an end. */
const DASHES = Array.from({ length: 32 }, (_, index) => index);

/** The mark joins the body's own flow: the finals' fade and short rise, half the travel. */
const DRAFTING_ARRIVAL = FadeInDown.duration(QUIET_MOTION_DURATION_MS)
  .withInitialValues({ transform: [{ translateY: 6 }] })
  .reduceMotion(ReduceMotion.System);

/** The mark leaves when the slice's final lands, inside the world's exit beat. */
const DRAFTING_EXIT = FadeOut.duration(EXIT_MOTION_DURATION_MS).reduceMotion(ReduceMotion.System);

/**
 * The body's one live mark: the sheet is drafting the open slice. Flush in the
 * next-sentence slot, a spool and its word in Sanded Wood with a dashed Muslin
 * Sage thread feeding between them — no chip, no fill, no rule. It carries no
 * word of the draft, and it is silent to assistive technology — the strip's
 * "Listening" is the only spoken state. Reduced motion freezes the thread.
 */
export function DictationDrafting() {
  const reduced = useReducedMotion();

  return (
    <Animated.View
      testID="dictation-drafting"
      aria-hidden
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      pointerEvents="none"
      entering={DRAFTING_ARRIVAL}
      exiting={DRAFTING_EXIT}
      className="flex-row items-center gap-2"
    >
      <Icon as={Spool} className="text-primary size-5" />
      <View testID="dictation-drafting-thread" className="flex-1 overflow-hidden">
        <Animated.View
          className="flex-row items-center gap-1.5"
          style={
            reduced
              ? undefined
              : {
                  animationName: FEED,
                  animationDuration: `${THREAD_MOTION_MS}ms`,
                  animationIterationCount: "infinite",
                  animationTimingFunction: "linear",
                }
          }
        >
          {DASHES.map((dash) => (
            <View key={dash} className="bg-secondary h-0.5 w-1.5 rounded-full" />
          ))}
        </Animated.View>
      </View>
      <Text variant="labelSm" className="text-primary">
        Drafting…
      </Text>
    </Animated.View>
  );
}
