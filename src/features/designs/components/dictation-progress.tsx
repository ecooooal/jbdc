import { View } from "react-native";
import Animated, { css, useReducedMotion } from "react-native-reanimated";
import { RECORDING_LIMIT_MS } from "@/features/speech";
import { EASE_OUT_CSS, QUIET_MOTION_DURATION_MS } from "@/shared/lib/motion";

/**
 * The run's remaining time as one mark: thirty stations, one per two seconds of
 * the sixty. The meter's 20px box and its 2px hairline gap are the mark, not
 * DESIGN spacing tokens; the retired waveform carried the same note.
 */
const STATIONS = 30;

/** The meter's box, in points, that the reference's fraction maps onto. */
const METER_HEIGHT = 20;

/** The reference's deterministic, smoothed pseudo-random source, seed 7. */
function mulberry32(seed: number): () => number {
  let state = seed;

  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);

    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The fixed silhouette: one generator run at module scope, so every render
 * draws the same mark. Each fraction is mapped onto the meter's box and snapped
 * to the nearest half point, the finest step a bar this small reads at.
 */
const STATION_HEIGHTS: readonly number[] = (() => {
  const rand = mulberry32(7);
  let prev = 0.5;

  return Array.from({ length: STATIONS }, (_, index) => {
    const envelope = 0.55 + 0.45 * Math.sin((Math.PI * (index + 0.5)) / STATIONS);

    prev = prev * 0.45 + rand() * 0.55;

    const height = Math.min(1, Math.max(0.14, prev * envelope * 1.25 + 0.1));

    return Math.round(height * METER_HEIGHT * 2) / 2;
  });
})();

/**
 * The meter's arrival: each station rises from nothing as the word lands. The
 * 140ms and the 2ms stagger are the mark, not DESIGN tokens; the last station
 * settles inside the Quiet Turn.
 */
const ENTER_MOTION_DURATION_MS = 140;
const ENTER_STAGGER_MS = 2;

/** The stations write themselves in from the left: opacity with the rise. */
const ENTER = css.keyframes({
  from: { opacity: 0, transform: [{ scaleY: 0 }] },
  to: { opacity: 1, transform: [{ scaleY: 1 }] },
});

/** Reduced motion keeps the arrival's fade and drops the rise. */
const ENTER_FADE = css.keyframes({
  from: { opacity: 0 },
  to: { opacity: 1 },
});

/**
 * The strip's live meter. Presentation only: the reducer owns the run's time,
 * and this reads the remaining milliseconds it already carries. The last
 * stations go first, so the line drains from the right toward the chevron; a
 * station that is gone collapses to nothing inside the Quiet Turn. The stations
 * are Sanded Wood; they rise from nothing, left to right, as the word lands,
 * and drain to nothing in the same beat. Reduced motion keeps the fade and
 * drops the scale, and a drained station keeps its full height.
 */
export function DictationProgress({ remainingMs }: { remainingMs: number }) {
  const reduced = useReducedMotion();
  const drained = Math.min(
    STATIONS,
    Math.floor(((RECORDING_LIMIT_MS - remainingMs) / RECORDING_LIMIT_MS) * STATIONS),
  );

  return (
    <View
      testID="dictation-progress"
      aria-hidden
      accessible={false}
      importantForAccessibility="no"
      accessibilityElementsHidden
      pointerEvents="none"
      className="h-5 flex-1 flex-row items-center gap-[2px]"
    >
      {STATION_HEIGHTS.map((height, index) => {
        const gone = index >= STATIONS - drained;

        return (
          <Animated.View
            key={index}
            testID="dictation-progress-bar"
            className="bg-primary flex-1 rounded-full"
            style={{
              height,
              opacity: gone ? 0 : 1,
              ...(reduced ? {} : { transform: [{ scaleY: gone ? 0 : 1 }] }),
              transitionProperty: reduced ? "opacity" : ["transform", "opacity"],
              transitionDuration: `${QUIET_MOTION_DURATION_MS}ms`,
              transitionTimingFunction: EASE_OUT_CSS,
              animationName: reduced ? ENTER_FADE : ENTER,
              animationDuration: `${ENTER_MOTION_DURATION_MS}ms`,
              animationDelay: `${index * ENTER_STAGGER_MS}ms`,
              animationTimingFunction: EASE_OUT_CSS,
              animationFillMode: "backwards",
            }}
          />
        );
      })}
    </View>
  );
}
