// Expo's preset installs lazy globals (fetch, URL, structuredClone, ...) that
// `require` their implementation on first read. Jest 30 reads every enumerable
// global during teardown, where a lazy require is illegal. Resolve them while
// setup code still may require.
void globalThis.structuredClone;
void globalThis.URL;
void globalThis.URLSearchParams;
void globalThis.DOMException;
void globalThis.TextDecoderStream;
void globalThis.TextEncoderStream;
void globalThis.fetch;
void globalThis.__ExpoImportMetaRegistry;

// React Native's JS environment provides the idle timer the Library's filter
// sheet warms its body on; Jest's Node environment does not. A zero-delay timer
// is the closest stand-in: it runs after the current commit and never holds the
// sheet's open, which builds the body itself until the idle beat arrives.
if (typeof globalThis.requestIdleCallback !== "function") {
  globalThis.requestIdleCallback = (callback) => {
    const handle = setTimeout(() => callback({ didTimeout: false, timeRemaining: () => 0 }), 0);

    return handle;
  };
  globalThis.cancelIdleCallback = (handle) => clearTimeout(handle);
}

// Reanimated 4 initializes native worklets on import and cannot load under the
// Node test environment. The UI kit only needs its Animated wrapper and the
// fade presets, so a tiny stand-in keeps the render tests running without the
// native worklets runtime.
jest.mock("react-native-reanimated", () => {
  const { View, Text } = require("react-native");
  const Animated = { View, Text, createAnimatedComponent: (Component) => Component };

  return {
    __esModule: true,
    default: Animated,
    // Animated styles are worked out in a worklet; running the factory once
    // against the stand-in's values keeps it callable.
    useAnimatedStyle: (factory) => factory(),
    // A derived value is only a snapshot in the stand-in: the worklet reads a
    // plain number, as the progress bar's width does.
    useDerivedValue: (factory) => {
      const value = factory();

      return { value, get: () => value };
    },
    // The progress bar interpolates its percentage into a width; the stand-in
    // answers the same linear stop, clamped like the real Extrapolation.CLAMP.
    interpolate: (value, input, output) => {
      if (value <= input[0]) return output[0];
      if (value >= input[input.length - 1]) return output[output.length - 1];
      const index = input.findIndex((stop, at) => at > 0 && value <= stop);
      const start = input[index - 1];
      const end = input[index];
      const fraction = (value - start) / (end - start);
      return output[index - 1] + fraction * (output[index] - output[index - 1]);
    },
    withSpring: (toValue) => toValue,
    Extrapolation: { CLAMP: "clamp" },
    // The stage tabs' fill and press share one value each; the stand-in keeps
    // the get/set surface and resolves each timing to its target value.
    useSharedValue: (initial) => {
      let current = initial;

      return {
        get: () => current,
        set: (next) => {
          current = typeof next === "function" ? next(current) : next;
        },
      };
    },
    withTiming: (toValue) => toValue,
    // The filter sheet's chosen fill carries its ink across as it rises; the
    // stand-in resolves each colour stop to the one the value has reached.
    interpolateColor: (value, input, output) =>
      output[value >= input[input.length - 1] ? output.length - 1 : 0],
    // The delete control's press dip and the stage word's shift name their
    // curves as CSS timing functions; the transition itself never runs here.
    cubicBezier: () => "cubic-bezier(0.23, 1, 0.32, 1)",
    // The dictation waves name one CSS keyframes rule at module scope. The
    // stand-in hands the rule back untouched, since no frame ever runs here;
    // the root alias mirrors the spelling a suite may reach for.
    keyframes: (frames) => frames,
    css: {
      keyframes: (frames) => frames,
      create: (styles) => styles,
    },
    // The stage tabs' selection curve is only handed to withTiming, which the
    // stand-in resolves to its target; the curve itself never runs.
    Easing: { bezier: () => (t) => t },
    // The Detail section's arrival cross-fades within the quiet budget; the
    // builder only needs to stay chainable without the worklets runtime. The
    // dictation dock's reduced arrival names the world's ease-out, and that
    // chain must stay callable too.
    FadeIn: {
      duration: () => ({
        easing: () => ({
          delay: () => ({ reduceMotion: () => ({}) }),
          reduceMotion: () => ({}),
        }),
        delay: () => ({ reduceMotion: () => ({}) }),
        reduceMotion: () => ({}),
      }),
      reduceMotion: () => ({}),
    },
    // The FAB's upward expansion sets its duration before asking to respect the
    // system's reduce-motion setting; the stand-in keeps that chain callable.
    FadeInUp: {
      duration: () => ({
        reduceMotion: () => ({}),
      }),
    },
    // The pager's stage word rises into place as it cross-fades; the builder
    // only needs to stay chainable without the worklets runtime. The dictation
    // dock's arrival names the world's ease-out before its rise, and that chain
    // must stay callable too.
    FadeInDown: {
      duration: () => ({
        easing: () => ({
          delay: () => ({ reduceMotion: () => ({}) }),
          withInitialValues: () => ({
            delay: () => ({ reduceMotion: () => ({}) }),
            reduceMotion: () => ({}),
          }),
        }),
        withInitialValues: () => ({
          delay: () => ({ reduceMotion: () => ({}) }),
          reduceMotion: () => ({}),
        }),
      }),
    },
    FadeOut: {
      duration: () => ({
        reduceMotion: () => ({}),
      }),
      reduceMotion: () => ({}),
    },
    // The stage row collapses on the shared accordion's linear layout
    // transition; the stand-in only needs the builder chain to stay callable.
    LinearTransition: {
      duration: () => ({
        reduceMotion: () => ({}),
      }),
    },
    ReduceMotion: { System: "system" },
    // The image detail follows its growing question without a slide when the
    // system asks, and the dictation control drops its bounce and rings. A
    // suite flips this global before mounting and restores it in afterEach.
    useReducedMotion: () => globalThis.__reducedMotion === true,
    // The Detail's arrival builder is only read when the screen mounts; the
    // stand-in keeps the chain callable without a worklets runtime.
    ZoomIn: {
      duration: () => ({
        withInitialValues: () => ({}),
      }),
    },
  };
});

// Haptics are native. The dictation control fires one light impact on the
// press and nothing else yet; the stand-in records that call, and the other
// two families wait for the steps that use them.
jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(),
  selectionAsync: jest.fn(),
  notificationAsync: jest.fn(),
  ImpactFeedbackStyle: {
    Light: "light",
    Medium: "medium",
    Heavy: "heavy",
    Soft: "soft",
    Rigid: "rigid",
  },
  NotificationFeedbackType: { Success: "success", Warning: "warning", Error: "error" },
}));

// Uniwind compiles classNames to styles at build time; Jest has no stylesheet,
// so the resolver hands back a stand-in per style family. The rendered suites
// assert structure and text, never a resolved colour.
jest.mock("uniwind", () => {
  const actual = jest.requireActual("uniwind");

  return {
    ...actual,
    useResolveClassNames: (className) => {
      if (className.startsWith("text-")) return { color: "#000000" };
      if (className.startsWith("bg-")) return { backgroundColor: "#000000" };
      return {};
    },
  };
});

// The keyboard controller is a native module, and its scroll view is built on
// the reanimated internals the stand-in above replaces. Its own `jest/` mock is
// ESM and is not in `transformIgnorePatterns`, so the pieces the app uses are
// mapped instead. A test that needs keyboard behaviour belongs on a device,
// not here.
jest.mock("react-native-keyboard-controller", () => {
  const { ScrollView, View } = require("react-native");
  const keyboard = {
    height: { get: () => 0, value: 0 },
    progress: { get: () => 0, value: 0 },
  };
  const keyboardState = { height: 0, isVisible: false };
  const noSubscription = { remove: () => {} };

  return {
    KeyboardProvider: View,
    KeyboardAwareScrollView: ScrollView,
    KeyboardToolbar: View,
    useReanimatedKeyboardAnimation: () => keyboard,
    // The sheet reads the lead edge of the keyboard's move to lift its card,
    // and its current height when it mounts with the keys already up; a test
    // renders with no keyboard, so neither signal arrives.
    KeyboardEvents: { addListener: () => noSubscription },
    KeyboardController: { isVisible: () => false, state: () => keyboardState },
  };
});

// The bottom sheet's host is native code and cannot mount in Jest. A sheet's
// contents render directly in the tree that opened it, so rendered tests drive
// the composer the way the owner does. The inline peek host also exposes the
// controlled index — the detent the surface rests its card at — and the snap
// callback, so an Edit suite can read the strip's rest and drive the gesture
// rest; the host's own contract is sheet.test.tsx's job, not this file's.
jest.mock("@swmansion/react-native-bottom-sheet", () => {
  const React = require("react");
  const { View } = require("react-native");

  return {
    BottomSheetProvider: ({ children }) => React.createElement(View, null, children),
    ModalBottomSheet: ({ children }) => React.createElement(View, null, children),
    BottomSheet: ({ children, index, onIndexChange }) =>
      React.createElement(View, { testID: "bottom-sheet-host", index, onIndexChange }, children),
  };
});
