import { BadgeCheck, Ban, Check, Hammer, Lightbulb, Shirt } from "lucide-react-native";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import Animated, {
  cubicBezier,
  Easing,
  interpolateColor,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useResolveClassNames } from "uniwind";
import type { DesignStatus } from "@/features/database";
import { designStatusLabel } from "@/features/designs";
import type { Material } from "@/features/materials";
import { taxonomyLabel, type Collection } from "@/features/taxonomy";
import { Sheet, SheetBody, SheetFooter, SHEET_INSET } from "@/shared/components/sheet";
import { SheetHeader } from "@/shared/components/sheet-header";
import { Button } from "@/shared/components/ui/button";
import { Icon } from "@/shared/components/ui/icon";
import { Text } from "@/shared/components/ui/text";
import { cn } from "@/shared/lib/utils";
import { ALL_LIBRARY_STATUSES, type LibraryFilter } from "../lib/filter";
import { hasDefaultFacets, type LibraryScreenEvent } from "../lib/library-screen-reducer";

/** The chosen fill's arrival: inside the Quiet Turn budget, opacity and ink only. */
const CHOSEN_MS = 150;
const CHOSEN_EASE = Easing.bezier(0.23, 1, 0.32, 1);
/** The press wash and dip: under 150ms, so the control answers before the eye waits. */
const PRESS_MS = 120;
const PRESS_EASE = cubicBezier(0.23, 1, 0.32, 1);

/** A short, wide window can set the Statuses beside the lists. */
const COMPACT_HEIGHT = 600;
const COMPACT_WIDTH = 700;
/**
 * At 1.5 and above a two-up pill can no longer hold its Status label on one
 * line, and Android breaks the word itself. The five then stack one per row,
 * the same threshold the section switchers use, so no label ever breaks inside
 * a word.
 */
const STACKED_STATUS_FONT_SCALE = 1.5;

/** The sheet body's own gutter and the gap between its rows, from SheetBody. */
const BODY_PADDING = 48;
const BODY_GAP = 16;
/** A facet's index line, the air under it, and the air between two facets. */
const FACET_GAP = 16;
const HEAD_GAP = 8;

/** One row of a facet's hairline box: the whole row is the multi-select target. */
const ROW = "flex min-h-11 flex-row items-center gap-3 px-4 py-3";

/** The box's own corners, carried by the row's wash and its chosen fill. */
const EDGE_FIRST = "rounded-t-xl";
const EDGE_LAST = "rounded-b-xl";

/** The line a facet with no live entries reads. */
const EMPTY_FACET = "text-muted-foreground px-4 py-3 text-sm";

/**
 * A Status's own mark and colour. Its icon says which Status it is at rest; a
 * chosen pill takes that Status's fill under the ink that fill can carry, so
 * the facet reads its five states at a glance. Approved and Produced are both
 * wood — Sanded Wood moves a Design on, Deep Wood is the finished-work pill —
 * and each keeps a glyph that stays legible on the sheet in both appearances.
 */
const STATUS_LOOK: Record<
  DesignStatus,
  { icon: typeof Lightbulb; fill: string; ink: string; glyph: string }
> = {
  concept: {
    icon: Lightbulb,
    fill: "bg-muted",
    ink: "text-foreground",
    glyph: "text-muted-foreground",
  },
  in_development: {
    icon: Hammer,
    fill: "bg-secondary",
    ink: "text-secondary-foreground",
    glyph: "text-secondary",
  },
  approved: {
    icon: BadgeCheck,
    fill: "bg-primary",
    ink: "text-primary-foreground",
    glyph: "text-selection dark:text-primary",
  },
  produced: {
    icon: Shirt,
    fill: "bg-selection",
    ink: "text-selection-foreground",
    glyph: "text-selection dark:text-primary",
  },
  rejected: {
    icon: Ban,
    fill: "bg-destructive",
    ink: "text-destructive-foreground",
    glyph: "text-destructive",
  },
};

/** The four Statuses that carry a Design onward; Rejected ends it and stands apart. */
const ONWARD_STATUSES = ALL_LIBRARY_STATUSES.filter((status) => status !== "rejected");

/**
 * A token's colour, resolved for a Reanimated interpolation. The theme holds
 * literal hex per appearance, so the resolved value is the string the worklet
 * needs; a class that resolves to anything else is a bug, not a fallback.
 */
function useTokenColor(className: string): string {
  const { color } = useResolveClassNames(className) as { color?: string };

  if (typeof color !== "string") {
    throw new Error(`No colour resolved for ${className}`);
  }

  return color;
}

/**
 * A control's chosen value, turned once on mount and by the owner's tap after.
 * The first render already holds the state the sheet opened on, so a sheet that
 * opens on four chosen Statuses does not play four fills before the eye.
 */
function useChosenFill(checked: boolean) {
  const fill = useSharedValue(checked ? 1 : 0);
  const mounted = useRef(false);

  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }

    fill.set(
      withTiming(checked ? 1 : 0, {
        duration: CHOSEN_MS,
        easing: CHOSEN_EASE,
        reduceMotion: ReduceMotion.System,
      }),
    );
  }, [checked, fill]);

  return fill;
}

/**
 * The press of a whole control: the control dips to 0.98 in place while its
 * tonal wash arrives. Both run in the press budget, on the UI thread; reduced
 * motion keeps the wash and drops the dip.
 */
function usePress() {
  const reduced = useReducedMotion();
  const [pressed, setPressed] = useState(false);

  return {
    reduced,
    enter: () => setPressed(true),
    leave: () => setPressed(false),
    wash: {
      opacity: pressed ? 1 : 0,
      transitionProperty: "opacity",
      transitionDuration: `${reduced ? 0 : PRESS_MS}ms`,
      transitionTimingFunction: PRESS_EASE,
    },
    dip: {
      transform: [{ scale: pressed && !reduced ? 0.98 : 1 }],
      transitionProperty: "transform",
      transitionDuration: `${reduced ? 0 : PRESS_MS}ms`,
      transitionTimingFunction: PRESS_EASE,
    },
  } as const;
}

/**
 * Divides the room two facets can use between them: each takes what it holds
 * until the room runs out, then the ones still holding more share what is left.
 * So a two-row Collection never leaves a framed void while a long Material list
 * beside it needs the height, and a list that overruns the room clips at the
 * plate edge while its count above says how much sits below it.
 */
function shareHeight(desired: readonly number[], available: number): number[] {
  const sizes = desired.map(() => 0);
  let remaining = Math.max(0, available);
  let open = desired.map((_, index) => index).filter((index) => desired[index] > 0);

  while (open.length > 0) {
    const even = remaining / open.length;
    const fits = open.filter((index) => desired[index] <= even);

    if (fits.length === 0) {
      for (const index of open) sizes[index] = even;
      break;
    }

    for (const index of fits) {
      sizes[index] = desired[index];
      remaining -= desired[index];
    }

    open = open.filter((index) => !fits.includes(index));
  }

  return sizes;
}

/**
 * The sheet's index line: the facet's name, a Thread Line rule to the edge, and
 * the count of what it offers in the mono face. The rule is the same one the
 * Library's Collection headers draw, so the sheet reads as an index of the same
 * ledger; the count says how much sits below a list clipped at the plate edge.
 */
function FacetHead({ label, count }: { label: string; count?: number }) {
  return (
    <View className="flex-row items-center gap-3">
      <Text role="heading" className="text-muted-foreground text-xs font-medium">
        {label}
      </Text>
      <View className="bg-border h-px flex-1" />
      {count !== undefined ? (
        <Text className="text-muted-foreground font-mono text-xs leading-4">{count}</Text>
      ) : null}
    </View>
  );
}

/**
 * One Status as a pill: its own icon and its own colour. A chosen pill takes
 * its fill, its ink crossing over as the fill rises and its glyph swapping for
 * the fill's ink at the same rate, so the pill turns rather than snaps. The
 * four that carry a Design onward sit in a 2×2 index, and Rejected keeps its
 * own line under a leader rule — the Separate Exit Rule, read at a glance.
 */
function StatusPill({
  status,
  checked,
  onPress,
  leader = false,
  className,
}: {
  status: DesignStatus;
  checked: boolean;
  onPress: () => void;
  /** Draws the rule that sets the ending Status apart from the four above. */
  leader?: boolean;
  className?: string;
}) {
  const look = STATUS_LOOK[status];
  const label = designStatusLabel(status);
  const fill = useChosenFill(checked);
  const press = usePress();
  const ink = useTokenColor("text-foreground");
  const onFill = useTokenColor(look.ink);

  const fillStyle = useAnimatedStyle(() => ({ opacity: fill.get() }));
  const restStyle = useAnimatedStyle(() => ({ opacity: 1 - fill.get() }));
  const inkStyle = useAnimatedStyle(() => ({
    color: interpolateColor(fill.get(), [0, 1], [ink, onFill]),
  }));

  return (
    <View className={cn("flex-row gap-2", className)}>
      <Pressable
        role="checkbox"
        accessibilityLabel={label}
        accessibilityState={{ checked }}
        onPress={onPress}
        onPressIn={press.enter}
        onPressOut={press.leave}
        pressRetentionOffset={16}
        className="flex-1"
      >
        <Animated.View
          style={press.dip}
          className={cn(
            "min-h-11 flex-row items-center gap-2 rounded-full border px-3",
            checked ? "border-transparent" : "border-border",
          )}
        >
          <Animated.View
            pointerEvents="none"
            style={fillStyle}
            className={cn("absolute inset-0 rounded-full", look.fill)}
          />
          <Animated.View
            pointerEvents="none"
            style={press.wash}
            className={cn(
              "absolute inset-0 rounded-full",
              checked ? "bg-foreground/10" : "bg-accent",
            )}
          />
          <View className="size-4 items-center justify-center">
            <Animated.View style={restStyle} className="absolute">
              <Icon as={look.icon} aria-hidden className={cn("size-4", look.glyph)} />
            </Animated.View>
            <Animated.View style={fillStyle} className="absolute">
              <Icon as={look.icon} aria-hidden className={cn("size-4", look.ink)} />
            </Animated.View>
          </View>
          <Animated.Text
            className="flex-1 text-sm font-medium leading-5"
            style={inkStyle}
            numberOfLines={2}
          >
            {label}
          </Animated.Text>
        </Animated.View>
      </Pressable>
      {leader ? (
        <View className="flex-1 justify-center">
          <View className="bg-border h-px" />
        </View>
      ) : null}
    </View>
  );
}

/**
 * The Status facet's home: the four onward pills in an index, with Rejected on
 * its own line under a leader rule — or, at a large text scale, all five in one
 * column so no label has to break inside a word.
 */
function StatusFacet({
  filter,
  send,
  stacked,
}: {
  filter: LibraryFilter;
  send: (event: LibraryScreenEvent) => void;
  stacked: boolean;
}) {
  return (
    <View testID="filter-statuses" className={cn("gap-2", stacked && "pt-1")}>
      {stacked
        ? ONWARD_STATUSES.map((status) => (
            <StatusPill
              key={status}
              status={status}
              checked={filter.statuses.includes(status)}
              onPress={() => send({ type: "status-toggled", status })}
            />
          ))
        : [ONWARD_STATUSES.slice(0, 2), ONWARD_STATUSES.slice(2)].map((pair, row) => (
            <View key={row} className="flex-row gap-2">
              {pair.map((status) => (
                <StatusPill
                  key={status}
                  className="flex-1"
                  status={status}
                  checked={filter.statuses.includes(status)}
                  onPress={() => send({ type: "status-toggled", status })}
                />
              ))}
            </View>
          ))}
      <View className={cn(stacked && "pt-2")}>
        <StatusPill
          leader={!stacked}
          status="rejected"
          checked={filter.statuses.includes("rejected")}
          onPress={() => send({ type: "status-toggled", status: "rejected" })}
        />
      </View>
    </View>
  );
}

/**
 * One list facet: its index line over a box that takes the height its rows need
 * until the sheet has no more to give, and then scrolls alone. The box is sized
 * by the sheet, so it never draws a framed void and never cuts a row through
 * its letters at the plate's edge.
 */
function FacetList({
  label,
  count,
  height,
  testID,
  empty,
  onContentHeight,
  children,
}: {
  label: string;
  count: number;
  height: number;
  testID: string;
  empty: string;
  onContentHeight: (height: number) => void;
  children: ReactNode;
}) {
  return (
    <View className="min-h-0 gap-2">
      <FacetHead label={label} count={count} />
      <View
        testID={testID}
        style={{ height }}
        className="border-border min-h-0 overflow-hidden rounded-xl border"
      >
        {count === 0 ? (
          <Text className={EMPTY_FACET}>{empty}</Text>
        ) : (
          <ScrollView
            className="flex-1"
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            onContentSizeChange={(_, contentHeight) => onContentHeight(contentHeight)}
          >
            {children}
          </ScrollView>
        )}
      </View>
    </View>
  );
}

/**
 * One multi-select row: a chosen row takes the same Deep Wood fill as a choice,
 * rising over the paper in the quiet budget while its ink crosses to Unbleached
 * Paper and its check fades in with it. The fill and the wash round with the box
 * at its first and last row, so a press never paints a square corner inside the
 * plate. The whole row dips to 0.98 on the press while the tonal wash answers
 * with it — a sheet's choice row, exactly as the other sheets set it.
 */
function FacetRow({
  label,
  checked,
  divided,
  first,
  last,
  onPress,
}: {
  label: string;
  checked: boolean;
  divided: boolean;
  first: boolean;
  last: boolean;
  onPress: () => void;
}) {
  const fill = useChosenFill(checked);
  const press = usePress();
  const ink = useTokenColor("text-foreground");
  const cream = useTokenColor("text-selection-foreground");

  const fillStyle = useAnimatedStyle(() => ({ opacity: fill.get() }));
  const checkStyle = useAnimatedStyle(() => ({
    opacity: fill.get(),
    transform: [{ scale: 0.85 + 0.15 * fill.get() }],
  }));
  const inkStyle = useAnimatedStyle(() => ({
    color: interpolateColor(fill.get(), [0, 1], [ink, cream]),
  }));

  return (
    <Pressable
      role="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked }}
      onPress={onPress}
      onPressIn={press.enter}
      onPressOut={press.leave}
      pressRetentionOffset={16}
      className={cn("min-h-11", divided && "border-border border-t")}
    >
      <Animated.View style={press.dip} className={cn(ROW, first && EDGE_FIRST, last && EDGE_LAST)}>
        <Animated.View
          pointerEvents="none"
          style={fillStyle}
          className={cn("bg-selection absolute inset-0", first && EDGE_FIRST, last && EDGE_LAST)}
        />
        <Animated.View
          pointerEvents="none"
          style={press.wash}
          className={cn(
            "absolute inset-0",
            checked ? "bg-foreground/10" : "bg-accent",
            first && EDGE_FIRST,
            last && EDGE_LAST,
          )}
        />
        <Animated.Text
          className={cn("flex-1 font-sans text-base", checked && "font-medium")}
          style={inkStyle}
        >
          {label}
        </Animated.Text>
        <View className="w-4 items-center">
          <Animated.View style={checkStyle}>
            <Icon as={Check} aria-hidden className="text-selection-foreground size-4" />
          </Animated.View>
        </View>
      </Animated.View>
    </Pressable>
  );
}

/**
 * The Library's filter sheet: Status as five coloured, icon-led pills, then
 * Collection and Material as two lists that scroll on their own between a
 * pinned title and a pinned decision — the sheet itself never scrolls, so Done
 * is always at hand and each list keeps its own place. Every choice applies live
 * — the grid behind the sheet moves as the Owner taps — and Done closes it.
 * Status offers all five, with the default four chosen. Collection and Material
 * read the live, non-deleted lists, so a removed entry never appears here. Clear
 * filters resets the three facets and leaves the query alone. Color stays state:
 * a chosen Status takes its own fill, a chosen row takes Deep Wood.
 *
 * The two lists are given their heights by the card: each asks for what its
 * rows need, and the room left over after the title, the Statuses, and the
 * decision is shared between them. A short list never draws a framed void, a
 * long one scrolls inside its own box, and the card measures to the whole.
 */
export function FilterSheet({
  open,
  filter,
  collections,
  materials,
  send,
}: {
  open: boolean;
  filter: LibraryFilter;
  collections: readonly Collection[];
  materials: readonly Material[];
  send: (event: LibraryScreenEvent) => void;
}) {
  const insets = useSafeAreaInsets();
  const { height, width, fontScale } = useWindowDimensions();
  /** The fixed rows' height, measured; until then the lists take what they need. */
  const [topChrome, setTopChrome] = useState(0);
  const [bottomChrome, setBottomChrome] = useState(0);
  /** What each list's rows really need, once laid out. */
  const [rowsHeight, setRowsHeight] = useState({ collections: 0, materials: 0 });

  const compact = height < COMPACT_HEIGHT && width >= COMPACT_WIDTH;
  /** One pill per row: a short-wide column already reads that way. */
  const stackStatuses = fontScale >= STACKED_STATUS_FONT_SCALE;

  // The card's inner ceiling, and the room the two boxes may share inside it.
  const bodyMax = height - insets.top - insets.bottom - SHEET_INSET * 2;
  const listRoom = bodyMax - BODY_PADDING - topChrome - bottomChrome - BODY_GAP * 2;
  // Each facet's index line and the air under it, plus the air between facets.
  const headHeight = 16 * fontScale;
  const boxRoom = Math.max(0, listRoom - 2 * (headHeight + HEAD_GAP) - FACET_GAP);

  // A row of one line is 24 points of type over 12 and 12 of padding; before the
  // rows lay out, that is what each list says it needs.
  const rowHeight = 24 * fontScale + 24;
  // An empty facet's one quiet line of small type, its padding, and the box's
  // hairline; it grows with the Owner's text scale so the line never clips.
  const emptyBox = Math.ceil(20 * fontScale) + 26;
  const wanted = [
    collections.length === 0
      ? emptyBox
      : Math.max(rowsHeight.collections, collections.length * rowHeight) + 2,
    materials.length === 0
      ? emptyBox
      : Math.max(rowsHeight.materials, materials.length * rowHeight) + 2,
  ];
  // An empty facet holds one line whatever the room; the rest share what is left.
  const flexibleRoom =
    boxRoom - (collections.length === 0 ? emptyBox : 0) - (materials.length === 0 ? emptyBox : 0);
  const shared = shareHeight(
    [collections.length === 0 ? 0 : wanted[0], materials.length === 0 ? 0 : wanted[1]],
    flexibleRoom,
  );
  const boxHeights = [
    collections.length === 0 ? emptyBox : shared[0],
    materials.length === 0 ? emptyBox : shared[1],
  ];

  function dismiss(): void {
    send({ type: "sheet-dismissed" });
  }

  return (
    <Sheet open={open} onClose={dismiss}>
      {open ? (
        <SheetBody testID="filter-sheet" style={{ maxHeight: bodyMax }}>
          <View
            className="gap-4"
            onLayout={(event) => setTopChrome(event.nativeEvent.layout.height)}
          >
            <SheetHeader title="Filter" closeLabel="Close filter" onClose={dismiss} />

            {compact ? null : (
              <View className="gap-2">
                <FacetHead label="Status" />
                <StatusFacet filter={filter} send={send} stacked={stackStatuses} />
              </View>
            )}
          </View>

          <View className={cn("min-h-0 min-w-0", compact ? "flex-row gap-4" : "")}>
            {compact ? (
              <View className="w-2/5 shrink-0 gap-2">
                <FacetHead label="Status" />
                <StatusFacet filter={filter} send={send} stacked />
              </View>
            ) : null}

            <View className={cn("min-h-0 min-w-0 gap-4", compact && "flex-1")}>
              <FacetList
                label="Collection"
                count={collections.length}
                height={boxHeights[0]}
                testID="filter-collections"
                empty="No collections yet."
                onContentHeight={(measured) =>
                  setRowsHeight((current) =>
                    current.collections === measured
                      ? current
                      : { ...current, collections: measured },
                  )
                }
              >
                {collections.map((collection, index) => (
                  <FacetRow
                    key={collection.id}
                    label={taxonomyLabel(collection)}
                    checked={filter.collectionIds.includes(collection.id)}
                    divided={index > 0}
                    first={index === 0}
                    last={index === collections.length - 1}
                    onPress={() =>
                      send({ type: "collection-toggled", collectionId: collection.id })
                    }
                  />
                ))}
              </FacetList>

              <FacetList
                label="Material"
                count={materials.length}
                height={boxHeights[1]}
                testID="filter-materials"
                empty="No materials yet."
                onContentHeight={(measured) =>
                  setRowsHeight((current) =>
                    current.materials === measured ? current : { ...current, materials: measured },
                  )
                }
              >
                {materials.map((material, index) => (
                  <FacetRow
                    key={material.id}
                    label={material.name}
                    checked={filter.materialIds.includes(material.id)}
                    divided={index > 0}
                    first={index === 0}
                    last={index === materials.length - 1}
                    onPress={() => send({ type: "material-toggled", materialId: material.id })}
                  />
                ))}
              </FacetList>
            </View>
          </View>

          <View onLayout={(event) => setBottomChrome(event.nativeEvent.layout.height)}>
            <SheetFooter className="justify-between">
              <Button
                variant="ghost"
                disabled={hasDefaultFacets(filter)}
                onPress={() => send({ type: "filters-cleared" })}
              >
                <Text>Clear filters</Text>
              </Button>
              <Button onPress={dismiss}>
                <Text>Done</Text>
              </Button>
            </SheetFooter>
          </View>
        </SheetBody>
      ) : null}
    </Sheet>
  );
}
