import {
  cubicBezier,
  Easing,
  type EasingFunction,
  FadeIn,
  ReduceMotion,
} from "react-native-reanimated";

/** The world's motion budget: nothing announces, nothing outlives it. */
export const QUIET_MOTION_DURATION_MS = 200;

/**
 * The press beat: a control answers on the press-in, before the eye waits.
 * Every dip and wash in the app runs this long, and no longer.
 */
export const PRESS_MOTION_DURATION_MS = 120;

/**
 * A chosen value's arrival: a fill, check, or ink crossing that says a control
 * changed state. Inside the Quiet Turn, so the change reads as a turn.
 */
export const STATE_MOTION_DURATION_MS = 150;

/** A selection travelling between tabs: the journey rail's fill. */
export const SELECTION_MOTION_DURATION_MS = 180;

/** An exit: the outgoing content leaves before the incoming content settles. */
export const EXIT_MOTION_DURATION_MS = 90;

/**
 * How far a pressed control dips. Slight, never a pop; a row that would squish
 * the whole screen takes the tonal wash without it.
 */
export const PRESS_SCALE = 0.98;

/**
 * The world's one ease-out, for worklets. The strong end of the curve, so the
 * control answers at the press rather than easing in after it.
 */
export const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

/**
 * The same curve for a CSS transition or animation. Reanimated types a
 * transition's field as a function and an animation's as its own easing
 * interface, so the one value carries both faces; either way the runtime value
 * is the `cubicBezier` easing object.
 */
export const EASE_OUT_CSS = cubicBezier(0.23, 1, 0.32, 1) as unknown as ReturnType<
  typeof cubicBezier
> &
  EasingFunction;

/**
 * The Library's Detail arrival: the screen fades while its content settles
 * from a small zoom, so it reads as focusing in rather than sliding sideways.
 * Every other route keeps its default transition, and the zoom never
 * overshoots.
 */
export const DETAIL_ARRIVAL = {
  screen: { animation: "fade", animationDuration: QUIET_MOTION_DURATION_MS },
  zoom: { from: 0.96, duration: QUIET_MOTION_DURATION_MS },
} as const;

/**
 * An arrangement that replaces the one before it — a section after a tab
 * switch, or the Library's body when its view, grouping, or emptiness changes.
 * The incoming arrangement cross-fades inside the quiet budget, with no slide,
 * so the change reads as the same record turning its page rather than cutting
 * to a new one. Reduced motion resolves it on the spot.
 */
export const QUIET_ARRIVAL = FadeIn.duration(QUIET_MOTION_DURATION_MS).reduceMotion(
  ReduceMotion.System,
);
