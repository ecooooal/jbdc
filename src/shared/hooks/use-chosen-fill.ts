import { useEffect, useRef } from "react";
import { ReduceMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { EASE_OUT, STATE_MOTION_DURATION_MS } from "../lib/motion";

/**
 * A control's chosen value, turned once on mount and by the owner's tap after.
 * The first render already holds the state the surface opened on, so a sheet
 * that opens on four chosen values does not play four fills before the eye.
 *
 * The value is 0 at rest and 1 chosen, so a caller can drive both the fill's
 * opacity and the ink crossing from one shared value.
 */
export function useChosenFill(chosen: boolean) {
  const fill = useSharedValue(chosen ? 1 : 0);
  const mounted = useRef(false);

  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }

    fill.set(
      withTiming(chosen ? 1 : 0, {
        duration: STATE_MOTION_DURATION_MS,
        easing: EASE_OUT,
        reduceMotion: ReduceMotion.System,
      }),
    );
  }, [chosen, fill]);

  return fill;
}
