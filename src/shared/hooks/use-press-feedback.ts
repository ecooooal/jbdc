import { useState } from "react";
import { useReducedMotion } from "react-native-reanimated";
import { EASE_OUT_CSS, PRESS_MOTION_DURATION_MS, PRESS_SCALE } from "../lib/motion";

/**
 * The press a whole control takes: it dips in place while its tonal wash
 * arrives, both on the UI thread (React Native's own CSS transitions), and both
 * inside the press beat. Reduced motion keeps the wash and drops the dip.
 *
 * A full-width list row is the exception: it takes the wash and no dip, because
 * scaling it reads as the screen squishing rather than the row answering.
 */
export function usePressFeedback() {
  const reduced = useReducedMotion();
  const [pressed, setPressed] = useState(false);
  const duration = `${reduced ? 0 : PRESS_MOTION_DURATION_MS}ms`;

  return {
    reduced,
    pressed,
    onPressIn: () => setPressed(true),
    onPressOut: () => setPressed(false),
    wash: {
      opacity: pressed ? 1 : 0,
      transitionProperty: "opacity",
      transitionDuration: duration,
      transitionTimingFunction: EASE_OUT_CSS,
    },
    dip: {
      transform: [{ scale: pressed && !reduced ? PRESS_SCALE : 1 }],
      transitionProperty: "transform",
      transitionDuration: duration,
      transitionTimingFunction: EASE_OUT_CSS,
    },
  } as const;
}
