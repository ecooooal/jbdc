import type { ReactNode } from "react";
import { Pressable } from "react-native";
import Animated, { useReducedMotion } from "react-native-reanimated";
import { cn } from "@/shared/lib/utils";
import { EASE_OUT_CSS, PRESS_MOTION_DURATION_MS, PRESS_SCALE } from "@/shared/lib/motion";

/**
 * The dip needs an animated view to transition: the CSS transition props are
 * read by Reanimated on its own components, so the tap target is a Pressable
 * made animatable rather than the plain one.
 */
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** The press state and the three gestures a tap target's surface hands down. */
export type PressHighlightHandlers = {
  pressed: boolean;
  onPressIn: () => void;
  onPressOut: () => void;
  onPress: () => void;
};

/**
 * The Library's tap target: pressing dips it and lays a quiet wash over it. The
 * surface owns whether it is pressed and when the tap's action runs, so the
 * wash stays up through the held beat while the Detail arrival follows.
 *
 * The wash is the same tonal one every paper control takes — Kraft on paper,
 * laid at half strength because it lies over the Design's own name and cover,
 * and the ink veil over photography, where Kraft would blot the image. The dip
 * and the wash both answer inside the press beat; reduced motion keeps the
 * wash and drops the dip.
 */
export function PressHighlight({
  accessibilityLabel,
  children,
  className,
  overlayClassName,
  wash = "paper",
  pressed,
  onPressIn,
  onPressOut,
  onPress,
}: {
  accessibilityLabel?: string;
  children: ReactNode;
  className?: string;
  /** The tint's corners, which follow the surface it covers. */
  overlayClassName?: string;
  /** Kraft on paper; the ink veil over a photograph. */
  wash?: "paper" | "ink";
} & PressHighlightHandlers) {
  const reduced = useReducedMotion();
  const duration = `${reduced ? 0 : PRESS_MOTION_DURATION_MS}ms`;

  return (
    <AnimatedPressable
      role="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      className={className}
      style={{
        transform: [{ scale: pressed && !reduced ? PRESS_SCALE : 1 }],
        transitionProperty: "transform",
        transitionDuration: duration,
        transitionTimingFunction: EASE_OUT_CSS,
      }}
    >
      {children}
      <Animated.View
        pointerEvents="none"
        testID="press-highlight"
        className={cn(
          "absolute inset-0",
          wash === "ink" ? "bg-foreground/5" : "bg-accent/50",
          overlayClassName,
        )}
        style={{
          opacity: pressed ? 1 : 0,
          transitionProperty: "opacity",
          transitionDuration: duration,
          transitionTimingFunction: EASE_OUT_CSS,
        }}
      />
    </AnimatedPressable>
  );
}
