import { router } from "expo-router";
import { ChevronLeft, Plus, Trash2 } from "lucide-react-native";
import { Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Sheet, SheetBody, SheetFooter } from "@/shared/components/sheet";
import { SheetHeader } from "@/shared/components/sheet-header";
import { Button } from "@/shared/components/ui/button";
import { Icon } from "@/shared/components/ui/icon";
import { Text } from "@/shared/components/ui/text";
import type { TaxonomyEntryKind } from "../lib/list-reducer";
import { taxonomyLabel } from "../lib/records";
import { useTaxonomyList } from "../lib/use-taxonomy-list";
import { useTaxonomyManagement } from "../lib/use-taxonomy-management";
import { NewEntryForm } from "./new-entry-form";

/** One live row as both the section and the delete question read it. */
type TaxonomyRow = {
  id: string;
  label: string;
  usage: number;
};

/** `1 design`, `2 designs`: the row's count in the mono voice. */
function designCount(usage: number): string {
  return `${usage} ${usage === 1 ? "design" : "designs"}`;
}

/** `<n> designs use <label>. They keep showing it.` — the one question's body. */
function usageSentence(label: string, usage: number): string {
  return `${designCount(usage)} ${usage === 1 ? "uses" : "use"} ${label}. They keep showing it.`;
}

/**
 * One list on the management screen: its name in the serif voice, then one
 * hairline box holding the live rows and the section's add action. A row is its
 * label, its count in the muted mono voice, and one trailing trash control;
 * the add action is the box's last row. An empty section keeps its box and one
 * quiet line, because the add action must stay reachable.
 */
function TaxonomySection({
  kind,
  title,
  addLabel,
  rows,
  onAdd,
  onDelete,
}: {
  kind: TaxonomyEntryKind;
  title: string;
  addLabel: string;
  rows: TaxonomyRow[];
  onAdd: () => void;
  onDelete: (id: string) => void;
}) {
  return (
    <View className="gap-2">
      <Text role="heading" className="font-serif text-lg font-semibold leading-tight">
        {title}
      </Text>
      <View className="border-border overflow-hidden rounded-xl border">
        {rows.length === 0 ? (
          <Text variant="muted" className="border-border border-b px-4 py-3">
            {kind === "category" ? "No categories yet." : "No collections yet."}
          </Text>
        ) : (
          rows.map((row) => (
            <View
              key={row.id}
              testID={`taxonomy-${kind}-${row.id}`}
              className="border-border flex-row items-center gap-3 border-b px-4 py-3"
            >
              <View className="min-w-0 flex-1 gap-1">
                <Text className="leading-6">{row.label}</Text>
                <Text className="text-muted-foreground font-mono text-xs leading-4">
                  {designCount(row.usage)}
                </Text>
              </View>
              <Button
                size="icon"
                variant="ghost"
                accessibilityLabel={`Delete ${row.label}`}
                accessibilityHint="Opens the delete question"
                hitSlop={4}
                onPress={() => onDelete(row.id)}
              >
                <Icon as={Trash2} className="text-muted-foreground size-4" />
              </Button>
            </View>
          ))
        )}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={addLabel}
          onPress={onAdd}
          className="active:bg-accent flex-row items-center gap-2 px-4 py-3"
        >
          <Icon as={Plus} className="text-muted-foreground size-4" />
          <Text>{addLabel}</Text>
        </Pressable>
      </View>
    </View>
  );
}

/**
 * Categories and collections, reached from the Library's gear menu. Two
 * sections list the live entries alphabetically with how many Designs use each;
 * each section adds an entry through the shared new-entry sheet, and a row's
 * trash control asks before it removes the entry. Removing is a soft delete: the
 * entry leaves every picker, while every Design that already chose it keeps
 * rendering its name. The list's decisions — which sheet is open and what the
 * delete question is about — live in its reducer; this component renders them.
 */
export function TaxonomyScreen() {
  const { categories, collections, error, status } = useTaxonomyManagement();
  const [state, send] = useTaxonomyList();

  const categoryRows: TaxonomyRow[] = categories.map((category) => ({
    id: category.id,
    label: category.name,
    usage: category.usage,
  }));
  const collectionRows: TaxonomyRow[] = collections.map((collection) => ({
    id: collection.id,
    label: taxonomyLabel(collection),
    usage: collection.usage,
  }));

  const confirming = state.confirming;
  const confirmingRow = confirming
    ? (confirming.kind === "category" ? categoryRows : collectionRows).find(
        (row) => row.id === confirming.id,
      )
    : undefined;

  return (
    <SafeAreaView style={{ flex: 1 }} className="bg-background" edges={["top", "left", "right"]}>
      <View className="flex-row items-center gap-2 px-4 pt-2">
        <Button
          size="icon"
          variant="ghost"
          accessibilityLabel="Back to library"
          hitSlop={4}
          onPress={() => router.back()}
        >
          <Icon as={ChevronLeft} />
        </Button>
        <Text variant="h4" className="flex-1 leading-tight">
          Categories and collections
        </Text>
      </View>

      {error ? (
        <Text className="text-destructive px-6 pt-4">{error.message}</Text>
      ) : status === "loading" ? null : (
        <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
          <View className="gap-6 px-6 pb-12 pt-2">
            <TaxonomySection
              kind="category"
              title="Categories"
              addLabel="New category"
              rows={categoryRows}
              onAdd={() => send({ type: "new-entry-opened", kind: "category" })}
              onDelete={(id) => send({ type: "delete-requested", kind: "category", id })}
            />

            <TaxonomySection
              kind="collection"
              title="Collections"
              addLabel="New collection"
              rows={collectionRows}
              onAdd={() => send({ type: "new-entry-opened", kind: "collection" })}
              onDelete={(id) => send({ type: "delete-requested", kind: "collection", id })}
            />
          </View>
        </ScrollView>
      )}

      <Sheet open={state.newEntry.kind !== null} onClose={() => send({ type: "new-entry-closed" })}>
        {state.newEntry.kind ? (
          <NewEntryForm
            kind={state.newEntry.kind}
            name={state.newEntry.name}
            error={state.newEntry.error}
            year={state.newEntry.year}
            onNameChange={(name) => send({ type: "new-entry-name-changed", name })}
            onYearChange={(year) => send({ type: "new-entry-year-changed", year })}
            onFact={(fact) => {
              if (fact.type === "created") {
                send({ type: "new-entry-created" });
                return;
              }

              if (fact.type === "refused") {
                send({ type: "new-entry-refused", message: fact.message });
                return;
              }

              send({ type: "new-entry-closed" });
            }}
          />
        ) : null}
      </Sheet>

      <Sheet
        open={confirming !== null && confirmingRow !== undefined}
        onClose={() => send({ type: "delete-dismissed" })}
      >
        {confirming && confirmingRow ? (
          <SheetBody testID="delete-taxonomy-sheet">
            <SheetHeader
              title={`Delete ${confirming.kind}?`}
              closeLabel={`Close delete ${confirming.kind}`}
              onClose={() => send({ type: "delete-dismissed" })}
            />
            <Text>{usageSentence(confirmingRow.label, confirmingRow.usage)}</Text>
            <SheetFooter>
              <Button size="sm" variant="ghost" onPress={() => send({ type: "delete-dismissed" })}>
                <Text>Keep</Text>
              </Button>
              <Button
                size="sm"
                variant="destructive"
                onPress={() => send({ type: "delete-confirmed" })}
              >
                <Text>
                  {confirming.kind === "category" ? "Delete category" : "Delete collection"}
                </Text>
              </Button>
            </SheetFooter>
          </SheetBody>
        ) : null}
      </Sheet>
    </SafeAreaView>
  );
}
