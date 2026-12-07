import {
  BottomSheet,
  ModalBottomSheet,
  type Detent,
  type SurfaceStyle,
} from "@swmansion/react-native-bottom-sheet";
import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Keyboard,
  ScrollView,
  View,
  type ColorValue,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { KeyboardController, KeyboardEvents } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useResolveClassNames } from "uniwind";
import { cn } from "@/shared/lib/utils";
import { SheetFrame, SheetSurface } from "./sheet-surface";
import { useSheetDepth } from "./sheet-stack";

/** The floating card's gap from the screen's sides, and above its bottom safe area. */
export const SHEET_INSET = 12;

/** The detent a peeked sheet rests at: its strip, or its full content. */
export type SheetRest = "peek" | "full";

/**
 * Whether the sheet a body sits inside is open. A body that unmounts with its
 * card only ever sees the open value and never reads this; a body that stays
 * built while its card is closed — the filter sheet, whose content is what made
 * its open late — reads `false` and takes itself out of reach, so a closed sheet
 * leaves nothing behind for a screen reader to swipe into or a press to find.
 */
const SheetPresent = createContext(true);

/**
 * DESIGN.md's Quiet Turn: a sheet arrives and leaves within 200ms. The same
 * spring carries the card between its two keyboard heights.
 */
const SHEET_SETTLE_MS = 200;

/** Where the keys are right now. Only asked when a sheet starts listening. */
function keyboardNow() {
  return { open: KeyboardController.isVisible(), height: KeyboardController.state().height };
}

/**
 * The height the keys hold the card at, from the leading edge of the keyboard's
 * move in either direction.
 *
 * The controller's settled state only reports a hide once the keys have
 * finished leaving, so a card that followed it would hang in the air for the
 * whole exit and then drop in one frame. The will-events let the card start back
 * down as the keys start down, and the host's spring carries it to its rest; on
 * the way up the same spring starts when the keys start rising.
 *
 * The showing frame announces the height. A hiding frame announces none, so the
 * last shown height stays on hand until the next show replaces it.
 *
 * Only an open sheet listens. A card that is closed has no detent to lift, and
 * a body that stays mounted while its card is closed — the filter sheet — would
 * otherwise re-resolve its detents, a native layout pass over the whole card,
 * every time a field on the screen behind it took the keys.
 *
 * Opening reads the keys afresh, in the render that opens the sheet, so a sheet
 * opened while they are already up lands at their height on its first frame
 * instead of waiting for a move that already happened. A sheet that closes keeps
 * the height it last lifted to, so the detents stay still under the card as it
 * leaves rather than re-anchoring its close; the next open reads them again.
 */
function useKeyboardLift(open: boolean): number {
  const [keyboard, setKeyboard] = useState(keyboardNow);
  const [wasOpen, setWasOpen] = useState(open);

  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setKeyboard(keyboardNow());
  }

  useEffect(() => {
    if (!open) return;

    const show = KeyboardEvents.addListener("keyboardWillShow", (event) =>
      setKeyboard({ open: true, height: event.height }),
    );
    const hide = KeyboardEvents.addListener("keyboardWillHide", () =>
      setKeyboard((previous) => ({ open: false, height: previous.height })),
    );

    return () => {
      show.remove();
      hide.remove();
    };
  }, [open]);

  return keyboard.open ? keyboard.height : 0;
}

/**
 * The sheet wrapper: the one place the app configures a modal bottom sheet. It
 * has a closed detent and a content detent, opens when the surface says it is
 * open, and reports every way the owner asks to close — a drag to the closed
 * detent, the scrim, a screen reader's dismiss, or Android's Back — through one
 * close fact. It carries no state and decides nothing: the surface that owns
 * the open state says what closing means.
 *
 * The sheet floats: a card inset from the sides, the status bar, and the bottom
 * safe area, with all four corners rounded, rather than a panel joined to the
 * screen's edge. Every sheet wears the same plate inside it — the dashed frame
 * the empty states use, on a paper tone that steps once per sheet stacked above
 * it. `SheetBody` draws the frame and the gutter, because its box ends at the
 * floating card while the native surface extends below it.
 *
 * Behind a sheet the screen takes the overlay tone, so the paper above it is
 * the only lit thing the eye has left.
 *
 * The content detent follows its measured content immediately, because a sheet
 * that animates its own content would otherwise lag behind the height it
 * measures.
 *
 * The keyboard lifts the card instead of growing it: the detent's bottom inset
 * grows to the keyboard's height, so the plate keeps its shape and its frame
 * whole, and the fields stay above the keys rather than the keys climbing into
 * the plate. The lift begins with the keys, in either direction, and the host
 * springs the card between the two heights, so the card travels with the
 * keyboard rather than arriving after it.
 *
 * A surface may ask for one more detent by passing `peek`, and that sheet is
 * hosted by the library's inline component instead of its modal one. A peeked
 * sheet is chrome over the Owner's own screen, never a modal decision: the form
 * beneath stays lit and reachable at the strip — the design has the Owner
 * editing fields under a peeked card — and the scrim, the screen reader's
 * dismiss, and Android's Back are all ways out this surface must not offer.
 * The inline host blocks none of the screen behind it. Its strip is a low
 * detent at its measured height, sitting between closed and content with the
 * same floating insets and keyboard lift as the card; the closed detent is
 * programmatic, so a drag skips it and never settles there, and closed is
 * reachable only through the surface's own reset, which the wrapper drives
 * through `index`. The surface hands the card the detent its state says it
 * rests at and hears the detent a gesture ends at; mid-drag position stays in
 * the host. A sheet without `peek` keeps the modal host, its two detents, and
 * its drag-to-close.
 */
export function Sheet({
  open,
  onClose,
  peek,
  children,
}: {
  open: boolean;
  onClose: () => void;
  /**
   * Ask for the peek detent. `height` is the strip's measured height in points;
   * `rest` is the detent the surface's state says the card rests at, which
   * controls it; `onRestChange` reports the detent a gesture ends at. The
   * surface keeps the rest — the wrapper holds none.
   */
  peek?: {
    height: number;
    rest: SheetRest;
    onRestChange?: (rest: SheetRest) => void;
  };
  children?: ReactNode;
}) {
  // DESIGN.md rounded.2xl, the corner a floating paper card takes. The class
  // resolves to the same numeric radii React Native styles use; the host's
  // surface contract narrows away React Native's wider `DimensionValue`
  // typing.
  const surfaceStyle = useResolveClassNames("rounded-2xl") as SurfaceStyle;
  // DESIGN.md's Photography Overlay is the world's one scrim tone, and the host
  // takes the colour rather than a class; the same resolution the radius uses
  // keeps it on the palette in both appearances.
  const scrim = useResolveClassNames("bg-overlay") as { backgroundColor?: ColorValue };
  const insets = useSafeAreaInsets();
  // The keyboard's height while it is up. It replaces the bottom safe area the
  // keys now cover, so the card keeps its floating gap above them instead of
  // letting them climb into the plate. It is tracked only while the card is
  // open, and read afresh on the render that opens it.
  const keyboardLift = useKeyboardLift(open);
  const id = useId();
  const depth = useSheetDepth(id, open);

  // A closed sheet leaves no field behind, so the keys go with it. Android
  // hands focus back to whatever field the page had focused before the sheet
  // opened, which raises the keyboard again the instant the sheet's own field
  // unmounts; dismissing once the card has settled puts it away for good. Only
  // a real close counts, so a sheet that mounts closed never takes the keyboard
  // from a field the owner is already typing in.
  const wasOpen = useRef(open);
  useEffect(() => {
    const closed = wasOpen.current && !open;
    wasOpen.current = open;
    if (!closed) return;

    const timer = setTimeout(() => Keyboard.dismiss(), SHEET_SETTLE_MS);
    return () => clearTimeout(timer);
  }, [open]);

  // The closed detent ignores insets; the open one floats the card clear of
  // the screen's sides and above the home indicator or gesture bar, and keeps
  // the same gap under the status bar when the content grows tall. An open
  // keyboard replaces the bottom safe area it covers. A peek sheet adds the
  // strip between them at its measured height, with the same floating insets
  // and keyboard lift as the card so it clears the home indicator and rides
  // the keys too; its closed detent is programmatic, so dragging skips it and
  // never settles there.
  //
  // The list is held for as long as its numbers are: a fresh array on every
  // render would re-resolve the host's detents — a native layout pass over the
  // whole card — for a screen render that never moved the sheet. The peek
  // object itself is not a number: it is rebuilt on every render, and only its
  // height reaches the detents.
  const peekHeight = peek?.height;
  const detents = useMemo<Detent[]>(() => {
    const floating = {
      start: SHEET_INSET,
      end: SHEET_INSET,
      bottom: Math.max(insets.bottom, keyboardLift) + SHEET_INSET,
    };
    const content: Detent = { value: "content", insets: floating };

    if (peekHeight === undefined) return [0, content];

    return [{ value: 0, programmatic: true }, { value: peekHeight, insets: floating }, content];
  }, [peekHeight, insets.bottom, keyboardLift]);

  if (peek !== undefined) {
    return (
      <BottomSheet
        detents={detents}
        topInset={insets.top + SHEET_INSET}
        index={!open ? 0 : peek.rest === "full" ? 2 : 1}
        onIndexChange={(index) => {
          // A gesture that commits at the strip or the content rests the card
          // there, and the surface records the fact. The closed detent is
          // programmatic, so index 0 only ever arrives from the controlled
          // close above and is never a rest.
          if (index === 1) peek.onRestChange?.("peek");
          else if (index === 2) peek.onRestChange?.("full");
        }}
        // The host springs the card to what its detents resolve to, so the
        // keyboard's lift and drop travel instead of snapping in one frame, and
        // a row added to a sheet makes room the same way.
        animateContentHeight
        settleDuration={SHEET_SETTLE_MS}
        surface={<SheetSurface depth={depth} />}
        surfaceStyle={surfaceStyle}
      >
        <SheetPresent.Provider value={open}>{children}</SheetPresent.Provider>
      </BottomSheet>
    );
  }

  return (
    <ModalBottomSheet
      detents={detents}
      topInset={insets.top + SHEET_INSET}
      index={open ? 1 : 0}
      onCloseRequest={onClose}
      onIndexChange={(index) => {
        if (index === 0) onClose();
      }}
      // The host springs the card to what its detents resolve to, so the
      // keyboard's lift and drop travel instead of snapping in one frame, and a
      // row added to a sheet makes room the same way.
      animateContentHeight
      settleDuration={SHEET_SETTLE_MS}
      scrimColor={scrim.backgroundColor}
      surface={<SheetSurface depth={depth} />}
      surfaceStyle={surfaceStyle}
    >
      <SheetPresent.Provider value={open}>{children}</SheetPresent.Provider>
    </ModalBottomSheet>
  );
}

/**
 * The one body the app's sheets share: the plate's inset frame, its inner
 * gutter, and the gap between its rows. The frame is anchored here rather than
 * in the native surface: the surface is sized against the host's whole sheet
 * and extends below the floating card, which clipped the frame's bottom border
 * away. The body's box ends at the card, so all four sides sit the same
 * distance from the edge.
 *
 * Twenty-four points of padding stands the content sixteen clear of the
 * dashed frame on every side — a section's distance, the same the dialogs use —
 * so the frame reads as the plate's rim rather than a second border crowding
 * every field. Fields keep sixteen between them, the sheet's own list rhythm.
 * `SheetHeader` and `SheetFooter` each add eight to that gap, so the title and
 * the closing row sit a section's distance from what they bracket.
 *
 * A body whose rows can outgrow the card asks for `scroll`, and then only its
 * rows move: the plate and the gutter stay where they are, and the sheet hugs
 * the rows until they reach the card's edge. That is what keeps a form's first
 * field and its footer reachable at the largest text scale, on the shortest
 * screen, with the keys up. The title and the closing row take `header` and
 * `footer`, which pin them above and below the rows, so a long list never
 * carries the way out off the top and the decision never sits below the fold
 * behind the last row. The notes sheet keeps its own arrangement — only
 * its list scrolls, under a header that stays put — and so does not ask for it.
 *
 * The rows are a scroll view that shrinks to the card, never one that fills it:
 * the sheet's content detent is measured from this body, so a filling scroll
 * view would resolve every sheet to the full height it could reach. The host's
 * own scroll coordination is left alone; a drag that starts in the rows is
 * delivered to the sheet at the rows' edge, as with any native scrollable.
 *
 * Sheets pass their test id through because each body is still the surface's
 * own; everything else about it belongs to the wrapper.
 */
export function SheetBody({
  testID,
  className,
  style,
  scroll = false,
  header,
  footer,
  children,
}: {
  testID?: string;
  className?: string;
  /**
   * The body's own ceiling. A body whose height is a column of fixed rows and
   * lists that can scroll sets the card's maximum here, so the lists shrink
   * inside it instead of growing under the card's edge; without one the body
   * hugs whatever it holds.
   */
  style?: StyleProp<ViewStyle>;
  /** Let the rows scroll inside the plate when they outgrow the card. */
  scroll?: boolean;
  /** The title row, pinned above the rows that scroll. */
  header?: ReactNode;
  /** The closing row, pinned below the rows that scroll. */
  footer?: ReactNode;
  children?: ReactNode;
}) {
  // A body that stays built while its card is closed keeps its layout — that is
  // the point, since the card measures to it — but leaves the interaction:
  // nothing in a closed sheet is announced, reachable, or tappable.
  const present = useContext(SheetPresent);
  const absence = present
    ? {}
    : ({
        pointerEvents: "none",
        accessibilityElementsHidden: true,
        importantForAccessibility: "no-hide-descendants",
      } as const);

  if (!scroll) {
    return (
      <View testID={testID} style={style} className={cn("gap-4 p-6", className)} {...absence}>
        <SheetFrame />
        {header}
        {children}
        {footer}
      </View>
    );
  }

  return (
    <View testID={testID} style={style} className={cn("shrink gap-4 p-6", className)} {...absence}>
      <SheetFrame />
      {header}
      <ScrollView
        testID="sheet-body-scroll"
        className="shrink"
        contentContainerClassName="gap-4"
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
      {footer}
    </View>
  );
}

/**
 * The closing row a sheet ends on: its actions on one line, set a section's
 * distance below the last field rather than a field's distance, so the footer
 * reads as the sheet's decision and not as another row of the form. `justify-end`
 * is the default; a sheet whose two actions sit at opposite ends of the decision
 * — Remove beside Close — overrides the alignment only.
 */
export function SheetFooter({ className, children }: { className?: string; children?: ReactNode }) {
  return (
    <View className={cn("flex-row items-center justify-end gap-2 pt-2", className)}>
      {children}
    </View>
  );
}
