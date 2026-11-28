import { router } from "expo-router";
import { Plus, Search, SlidersHorizontal } from "lucide-react-native";
import { useCallback, type ReactNode } from "react";
import { ScrollView, useWindowDimensions, View } from "react-native";
import Animated from "react-native-reanimated";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { designStatusLabel } from "@/features/designs";
import { useMaterials } from "@/features/materials/react";
import { useAppTheme, useCardDensity, useGrouping } from "@/features/settings/react";
import { taxonomyLabel } from "@/features/taxonomy";
import { useTaxonomy } from "@/features/taxonomy/react";
import { Button } from "@/shared/components/ui/button";
import { Icon } from "@/shared/components/ui/icon";
import { Text } from "@/shared/components/ui/text";
import { useReducerRunner } from "@/shared/hooks/use-reducer-runner";
import { QUIET_ARRIVAL } from "@/shared/lib/motion";
import {
  LIBRARY_GRID_GAP,
  LIBRARY_HORIZONTAL_PADDING,
  LIBRARY_SIDE_PADDING,
  libraryGrid,
} from "../lib/grid";
import {
  groupLibraryDesigns,
  orderedLibraryDesigns,
  type LibraryArrangement,
} from "../lib/grouping";
import {
  createInitialLibraryScreenState,
  libraryEmptyState,
  libraryNoMatchActionLabel,
  libraryPills,
  libraryScreenReducer,
  PRESS_HIGHLIGHT_HOLD_MS,
  type LibraryEmptyState,
  type LibraryScreenEffect,
  type LibraryScreenEvent,
} from "../lib/library-screen-reducer";
import type { LibraryDesign } from "../lib/query";
import { useLibraryDesigns } from "../lib/use-library-designs";
import { FilterSheet } from "./filter-sheet";
import { GroupControl } from "./group-control";
import { LibraryCard } from "./library-card";
import { FAB_SCROLL_CLEARANCE, LibraryFab } from "./library-fab";
import { LibraryPills } from "./library-pills";
import type { PressHighlightHandlers } from "./press-highlight";
import { SearchSheet } from "./search-sheet";
import { SettingsMenu } from "./settings-menu";
import { SingleView } from "./single-view";
import { SingleViewPage } from "./single-view-page";

/** The heading of the trailing group for designs in no Collection. */
const NO_COLLECTION_LABEL = "No collection";

/** The key and test id the unfiled group uses, where a Collection label would go. */
const NO_COLLECTION_KEY = "no-collection";

/** Splits the designs into the rows the chosen density asks for. */
function chunk<T>(items: readonly T[], size: number): T[][] {
  const rows: T[][] = [];

  for (let start = 0; start < items.length; start += size) {
    rows.push(items.slice(start, start + size));
  }

  return rows;
}

/** One section's grid: its designs chunked into two-per-row tiles. */
function SectionGrid<T extends LibraryDesign>({
  designs,
  columns,
  cardWidth,
  renderCard,
}: {
  designs: readonly T[];
  columns: number;
  cardWidth: number;
  renderCard: (design: T) => ReactNode;
}) {
  return (
    <View style={{ gap: LIBRARY_GRID_GAP }}>
      {chunk(designs, columns).map((row, index) => (
        <View
          key={row[0].id}
          testID={`library-row-${index}`}
          className="flex-row items-stretch"
          style={{ gap: LIBRARY_GRID_GAP }}
        >
          {row.map((design) => (
            <View key={design.id} style={{ width: cardWidth }}>
              {renderCard(design)}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

/** The density-2 body: the flat stream, or one grid under each Collection header. */
function DesignGrid<T extends LibraryDesign>({
  arrangement,
  columns,
  cardWidth,
  renderCard,
}: {
  arrangement: LibraryArrangement<T>;
  columns: number;
  cardWidth: number;
  renderCard: (design: T) => ReactNode;
}) {
  if (arrangement.kind === "grouped") {
    return (
      <View className="gap-6">
        {arrangement.sections.map((section) => (
          <View
            key={section.collection ?? NO_COLLECTION_KEY}
            testID={`library-section-${section.collection ?? NO_COLLECTION_KEY}`}
            className="gap-3"
          >
            <View className="flex-row items-center gap-3">
              <Text role="heading" className="text-muted-foreground text-xs font-medium">
                {section.collection ?? NO_COLLECTION_LABEL}
              </Text>
              <View className="bg-border h-px flex-1" />
            </View>
            <SectionGrid
              designs={section.designs}
              columns={columns}
              cardWidth={cardWidth}
              renderCard={renderCard}
            />
          </View>
        ))}
      </View>
    );
  }

  return (
    <View className="gap-6">
      <SectionGrid
        designs={arrangement.designs}
        columns={columns}
        cardWidth={cardWidth}
        renderCard={renderCard}
      />
    </View>
  );
}

/** The quiet copy each empty result carries. */
const EMPTY_STATE_COPY: Record<LibraryEmptyState, { title: string; body: string }> = {
  "empty-library": {
    title: "The library is empty",
    body: "Designs you add will appear here.",
  },
  "no-active": {
    title: "No active designs",
    body: "Rejected designs are hidden.",
  },
  "no-match": {
    title: "No designs match",
    body: "Try a different search or filter.",
  },
};

/**
 * The Library's empty state: one quiet line, its support, and the one action
 * that result offers — add the first Design, reveal every Status, or clear what
 * narrowed the result. The FAB keeps its corner above this.
 */
function LibraryEmptyView({
  state,
  noMatchActionLabel,
  onCreate,
  onShowAllStatuses,
  onClearNoMatch,
}: {
  state: LibraryEmptyState;
  noMatchActionLabel: string;
  onCreate: () => void;
  onShowAllStatuses: () => void;
  onClearNoMatch: () => void;
}) {
  const copy = EMPTY_STATE_COPY[state];
  const action =
    state === "empty-library"
      ? { label: "Create a design", onPress: onCreate, withIcon: true }
      : state === "no-active"
        ? { label: "Show all statuses", onPress: onShowAllStatuses, withIcon: false }
        : { label: noMatchActionLabel, onPress: onClearNoMatch, withIcon: false };

  return (
    <View
      testID={`library-empty-${state}`}
      className="flex-1 items-center justify-center gap-5 pb-16"
      style={{ paddingHorizontal: LIBRARY_SIDE_PADDING }}
    >
      <View className="items-center gap-2">
        <Text variant="h4">{copy.title}</Text>
        <Text variant="muted" className="text-center">
          {copy.body}
        </Text>
      </View>
      <Button onPress={action.onPress}>
        {action.withIcon ? <Icon as={Plus} /> : null}
        <Text>{action.label}</Text>
      </Button>
    </View>
  );
}

/**
 * The Library's two search actions, sharing one outlined shell: Search opens the
 * search sheet, Filter opens the filter sheet. Both act at once, so neither
 * carries a disabled state or a hint about a screen that does not exist.
 */
function LibraryActions({ onSearch, onFilter }: { onSearch: () => void; onFilter: () => void }) {
  return (
    <View className="border-input flex-row items-center overflow-hidden rounded-md border">
      <Button
        size="icon"
        variant="ghost"
        accessibilityLabel="Search"
        accessibilityHint="Opens the search sheet"
        className="h-12 w-12 rounded-none sm:h-12 sm:w-12"
        onPress={onSearch}
      >
        <Icon as={Search} />
      </Button>
      <View className="bg-border h-full w-px" />
      <Button
        size="icon"
        variant="ghost"
        accessibilityLabel="Filter"
        accessibilityHint="Opens the filter sheet"
        className="h-12 w-12 rounded-none sm:h-12 sm:w-12"
        onPress={onFilter}
      >
        <Icon as={SlidersHorizontal} />
      </Button>
    </View>
  );
}

/**
 * The Library screen: the designs the Owner is working on, in one view. The
 * single view pages one Design at a time at density 1, the grid shows two per
 * row at 2, or the empty state takes the body; the chosen density decides
 * between the pager and the grid, and the card width follows the viewport, so
 * rotating the device reflows the grid instead of breaking it. The chosen
 * grouping decides whether a grid is one flat stream or sections under their
 * Collection labels, and the pager walks the same ordered list.
 *
 * The grouping and emptiness each replace the whole body, so a change arrives
 * with the world's quiet fade rather than cutting between two arrangements.
 */
export function LibraryScreen() {
  const { density, setDensity } = useCardDensity();
  const { grouping, setGrouping } = useGrouping();
  const { scheme, setTheme } = useAppTheme();
  const taxonomy = useTaxonomy();
  const materials = useMaterials();
  const { width: viewportWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const screenWidth = Math.max(0, viewportWidth - insets.left - insets.right);
  const contentWidth = Math.max(0, screenWidth - LIBRARY_HORIZONTAL_PADDING);
  const { columns, cardWidth } = libraryGrid(density, contentWidth);

  // The press declares its own beats: the held highlight waits out its timer
  // and sends the elapsed fact back, and the open effect carries the Design.
  const perform = useCallback(
    (effect: LibraryScreenEffect, dispatch: (event: LibraryScreenEvent) => void) => {
      switch (effect.type) {
        case "hold-cards-open":
          setTimeout(
            () => dispatch({ type: "hold-elapsed", designId: effect.designId }),
            PRESS_HIGHLIGHT_HOLD_MS,
          );
          return;
        case "open-design":
          router.push({ pathname: "/designs/[id]", params: { id: effect.designId } });
          return;
      }
    },
    [],
  );

  const [state, dispatch] = useReducerRunner(
    libraryScreenReducer,
    createInitialLibraryScreenState,
    perform,
  );

  const library = useLibraryDesigns(state.filter);
  const arrangement = groupLibraryDesigns(library.designs, grouping);
  const emptyState =
    library.status === "ready"
      ? libraryEmptyState(state.filter, {
          designCount: library.designs.length,
          catalogHasDesigns: library.catalogHasDesigns,
        })
      : null;

  // The pills name their values from the live lists, so a renamed Collection or
  // Material reads back correctly without the filter storing anything but ids.
  const collectionNames = new Map(
    taxonomy.collections.map((collection) => [collection.id, taxonomyLabel(collection)]),
  );
  const materialNames = new Map(
    materials.materials.map((material) => [material.id, material.name]),
  );
  const pills = libraryPills(state.filter, {
    status: designStatusLabel,
    collection: (id) => collectionNames.get(id) ?? "Collection",
    material: (id) => materialNames.get(id) ?? "Material",
  });

  const pressFor = (designId: string): PressHighlightHandlers => ({
    pressed: state.press?.designId === designId,
    onPressIn: () => dispatch({ type: "press-started", designId }),
    onPressOut: () => dispatch({ type: "press-released", designId }),
    onPress: () => dispatch({ type: "card-tapped", designId }),
  });

  // The FAB keeps one corner at every density, so changing the grouping never
  // moves it. The single view's panel leaves that corner clear instead.
  const fabBottom = insets.bottom + 16;

  return (
    <SafeAreaView style={{ flex: 1 }} className="bg-background" edges={["top", "left", "right"]}>
      <View testID="library-content" className="flex-1">
        <View className="pt-6" style={{ paddingHorizontal: LIBRARY_SIDE_PADDING }}>
          {/* One row: the Group control that shapes the screen, then the
              actions that shape how it is read. The actions keep their right
              edge, and the row wraps only when the system text size outgrows
              the width; search and filter stay beside the settings gear. */}
          <View className="z-10 w-full flex-row flex-wrap items-center gap-3">
            <GroupControl grouping={grouping} onGroupingChange={setGrouping} />
            <View className="ms-auto flex-row items-center gap-3">
              <LibraryActions
                onSearch={() => dispatch({ type: "search-pressed" })}
                onFilter={() => dispatch({ type: "filter-pressed" })}
              />
              <SettingsMenu
                density={density}
                onDensityChange={setDensity}
                scheme={scheme}
                onThemeChange={setTheme}
              />
            </View>
          </View>

          {pills.length > 0 ? (
            <LibraryPills
              pills={pills}
              onPress={(pill) => dispatch({ type: "pill-pressed", facet: pill.kind })}
              onClear={(pill) =>
                pill.kind === "query"
                  ? dispatch({ type: "query-cleared" })
                  : dispatch({ type: "facet-pill-cleared", facet: pill.kind })
              }
            />
          ) : null}

          {library.error ? (
            <Text className="text-destructive mt-6">{library.error.message}</Text>
          ) : null}
        </View>

        {library.status === "loading" ? null : (
          <Animated.View
            // A different grouping, a different density, or a different empty
            // result replaces the whole body, so it arrives with the world's
            // quiet fade instead of cutting between two arrangements.
            key={`${density}:${grouping}:${emptyState ?? "filled"}`}
            entering={QUIET_ARRIVAL}
            className="flex-1"
          >
            {emptyState !== null ? (
              <LibraryEmptyView
                state={emptyState}
                noMatchActionLabel={libraryNoMatchActionLabel(state.filter)}
                onCreate={() => router.push("/designs/new")}
                onShowAllStatuses={() => dispatch({ type: "all-statuses-shown" })}
                onClearNoMatch={() => dispatch({ type: "no-match-action-pressed" })}
              />
            ) : density === 1 ? (
              <SingleView
                designs={orderedLibraryDesigns(arrangement)}
                width={screenWidth}
                renderPage={(design) => (
                  <SingleViewPage design={design} width={screenWidth} press={pressFor(design.id)} />
                )}
              />
            ) : (
              <View className="flex-1" style={{ paddingHorizontal: LIBRARY_SIDE_PADDING }}>
                <ScrollView
                  className="mt-6 flex-1"
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={{ paddingBottom: insets.bottom + FAB_SCROLL_CLEARANCE }}
                >
                  <DesignGrid
                    arrangement={arrangement}
                    columns={columns}
                    cardWidth={cardWidth}
                    renderCard={(design) => (
                      <LibraryCard design={design} press={pressFor(design.id)} />
                    )}
                  />
                </ScrollView>
              </View>
            )}
          </Animated.View>
        )}
      </View>

      <LibraryFab bottom={fabBottom} onAdd={() => router.push("/designs/new")} />

      <SearchSheet open={state.sheet === "search"} draft={state.queryDraft} send={dispatch} />
      <FilterSheet
        open={state.sheet === "filter"}
        filter={state.filter}
        collections={taxonomy.collections}
        materials={materials.materials}
        send={dispatch}
      />
    </SafeAreaView>
  );
}
