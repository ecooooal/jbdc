import { View } from "react-native";
import Animated, { css, useReducedMotion } from "react-native-reanimated";

/**
 * The bars' heights in points, one per bar. The 5/11/8/13 rhythm and the 70ms
 * stagger below are the design's spec, not a token scale.
 */
const BAR_HEIGHTS = [5, 11, 8, 13] as const;
const BAR_DELAYS = [0, 70, 140, 210] as const;

/**
 * The one keyframes rule the waveform owns: each bar breathes from just under
 * its height to full. It is declared at module scope so the loop registers one
 * rule rather than one per render.
 */
const BREATH = css.keyframes({
  from: { transform: [{ scaleY: 0.45 }], opacity: 0.45 },
  to: { transform: [{ scaleY: 1 }], opacity: 1 },
});

/**
 * The next sentence's slot: four Sage bars breathing on the live run's draft
 * cadence while a final holds the sheet. A heartbeat, never a level meter —
 * nothing here reads audio — and it carries no words, so assistive
 * technologies never see it.
 *
 * The 3px bar and the 3px gap are the spec's mark, not DESIGN tokens, and the
 * container is one body line high so the slot never opens a second line.
 */
export function DictationWaveform() {
  const reduced = useReducedMotion();

  return (
    <View
      testID="dictation-waveform"
      aria-hidden
      accessible={false}
      importantForAccessibility="no"
      accessibilityElementsHidden
      className="h-5 flex-row items-end gap-[3px]"
    >
      {BAR_HEIGHTS.map((height, index) => (
        <Animated.View
          key={height}
          testID="dictation-waveform-bar"
          className="bg-secondary w-[3px] rounded-full"
          style={[
            { height },
            reduced
              ? null
              : {
                  animationName: BREATH,
                  animationDuration: "400ms",
                  animationDirection: "alternate",
                  animationIterationCount: "infinite",
                  animationTimingFunction: "ease-in-out",
                  animationDelay: `${BAR_DELAYS[index]}ms`,
                },
          ]}
        />
      ))}
    </View>
  );
}
