import { Check } from "lucide-react-native";
import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { designStatusLabel } from "@/features/designs";
import type { Material } from "@/features/materials";
import { taxonomyLabel, type Collection } from "@/features/taxonomy";
import { Sheet, SheetBody, SheetFooter } from "@/shared/components/sheet";
import { SheetHeader } from "@/shared/components/sheet-header";
import { Button } from "@/shared/components/ui/button";
import { Icon } from "@/shared/components/ui/icon";
import { Text } from "@/shared/components/ui/text";
import { cn } from "@/shared/lib/utils";
import { ALL_LIBRARY_STATUSES, type LibraryFilter } from "../lib/filter";
import type { LibraryScreenEvent } from "../lib/library-screen-reducer";

/** One row of a facet's hairline box: the whole row is the multi-select target. */
const ROW =
  "active:scale-[0.98] flex min-h-11 flex-row items-center justify-between gap-3 px-4 py-3";
const CHOSEN_ROW = "bg-selection active:bg-selection/90";

/** The line a facet with no live entries reads. */
const EMPTY_FACET = "text-muted-foreground px-4 py-3 text-sm";

/** One facet's title over its hairline box of rows. */
function FacetSection({
  title,
  testID,
  children,
}: {
  title: string;
  testID: string;
  children: ReactNode;
}) {
  return (
    <View className="gap-2">
      <Text role="heading" className="text-muted-foreground text-xs font-medium">
        {title}
      </Text>
      <View testID={testID} className="border-border overflow-hidden rounded-xl border">
        {children}
      </View>
    </View>
  );
}

/** One multi-select row: a chosen row takes the same Deep Wood fill as a choice. */
function FacetRow({
  label,
  checked,
  divided,
  onPress,
}: {
  label: string;
  checked: boolean;
  divided: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      role="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked }}
      onPress={onPress}
      className={cn(
        ROW,
        divided && "border-border border-t",
        checked ? CHOSEN_ROW : "active:bg-accent",
      )}
    >
      <Text className={cn("flex-1", checked && "text-selection-foreground font-medium")}>
        {label}
      </Text>
      <View className="w-4 items-center">
        {checked ? <Icon as={Check} className="text-selection-foreground size-4" /> : null}
      </View>
    </Pressable>
  );
}

/**
 * The Library's filter sheet: Status, Collection, and Material as three
 * scrolling multi-select sections on the shared wrapper. Every choice applies
 * live — the grid behind the sheet moves as the Owner taps — and Done closes
 * it. Status offers all five, with the default four chosen. Collection and
 * Material read the live, non-deleted lists, so a removed entry never appears
 * here. Clear filters resets the three facets and leaves the query alone. Color
 * stays state: Deep Wood is a chosen facet.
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
  function dismiss(): void {
    send({ type: "sheet-dismissed" });
  }

  return (
    <Sheet open={open} onClose={dismiss}>
      {open ? (
        <SheetBody
          testID="filter-sheet"
          scroll
          header={<SheetHeader title="Filter" closeLabel="Close filter" onClose={dismiss} />}
          footer={
            <SheetFooter className="justify-between">
              <Button variant="ghost" onPress={() => send({ type: "filters-cleared" })}>
                <Text>Clear filters</Text>
              </Button>
              <Button onPress={dismiss}>
                <Text>Done</Text>
              </Button>
            </SheetFooter>
          }
        >
          {/* Three facets are three sections, not three fields: a section's
              24 points apart, and a facet's label eight above its own box. */}
          <View className="gap-6">
            <FacetSection title="Status" testID="filter-statuses">
              {ALL_LIBRARY_STATUSES.map((status, index) => (
                <FacetRow
                  key={status}
                  label={designStatusLabel(status)}
                  checked={filter.statuses.includes(status)}
                  divided={index > 0}
                  onPress={() => send({ type: "status-toggled", status })}
                />
              ))}
            </FacetSection>

            <FacetSection title="Collection" testID="filter-collections">
              {collections.length === 0 ? (
                <Text className={EMPTY_FACET}>No collections yet.</Text>
              ) : (
                collections.map((collection, index) => (
                  <FacetRow
                    key={collection.id}
                    label={taxonomyLabel(collection)}
                    checked={filter.collectionIds.includes(collection.id)}
                    divided={index > 0}
                    onPress={() =>
                      send({ type: "collection-toggled", collectionId: collection.id })
                    }
                  />
                ))
              )}
            </FacetSection>

            <FacetSection title="Material" testID="filter-materials">
              {materials.length === 0 ? (
                <Text className={EMPTY_FACET}>No materials yet.</Text>
              ) : (
                materials.map((material, index) => (
                  <FacetRow
                    key={material.id}
                    label={material.name}
                    checked={filter.materialIds.includes(material.id)}
                    divided={index > 0}
                    onPress={() => send({ type: "material-toggled", materialId: material.id })}
                  />
                ))
              )}
            </FacetSection>
          </View>
        </SheetBody>
      ) : null}
    </Sheet>
  );
}
