import { router } from "expo-router";
import { ChevronLeft, Trash2 } from "lucide-react-native";
import { Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ConfirmSheet } from "@/shared/components/confirm-sheet";
import { Sheet } from "@/shared/components/sheet";
import { Button } from "@/shared/components/ui/button";
import { AddRow, EmptyLine } from "@/shared/components/empty-state";
import { ListGroup } from "@/shared/components/list-group";
import { TermMark } from "@/shared/components/term-mark";
import { Icon } from "@/shared/components/ui/icon";
import { Text } from "@/shared/components/ui/text";
import type { TaxonomyEntryKind } from "../lib/list-reducer";
import { taxonomyLabel, type RenameEntry } from "../lib/records";
import { useTaxonomyList } from "../lib/use-taxonomy-list";
import { useTaxonomyManagement } from "../lib/use-taxonomy-management";
import { EditEntryForm } from "./edit-entry-form";
import { NewEntryForm } from "./new-entry-form";

/** One live row as the section, the edit sheet, and the delete question read it. */
type TaxonomyRow = {
  id: string;
  label: string;
  name: string;
  year: number | null;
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
 * One list on the management screen: its name in the serif voice under the
 * term's own mark, then one hairline box holding the live rows and the section's
 * add action. A row is its label, its count in the muted mono voice, and one
 * trailing trash control; its body opens the edit sheet and announces
 * `Edit <label>`, while the trash keeps its own control. The add action is the
 * box's last row. An empty section keeps its box and one quiet line, because the
 * add action must stay reachable.
 */
function TaxonomySection({
  kind,
  title,
  addLabel,
  rows,
  onAdd,
  onEdit,
  onDelete,
}: {
  kind: TaxonomyEntryKind;
  title: string;
  addLabel: string;
  rows: TaxonomyRow[];
  onAdd: () => void;
  onEdit: (row: TaxonomyRow) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <View className="gap-2">
      <View className="flex-row items-center gap-2">
        <TermMark term={kind} />
        <Text role="heading" variant="titleSm">
          {title}
        </Text>
      </View>
      <ListGroup>
        {rows.length === 0 ? (
          <EmptyLine divided>
            {kind === "category" ? "No categories yet." : "No collections yet."}
          </EmptyLine>
        ) : (
          rows.map((row) => (
            <View
              key={row.id}
              testID={`taxonomy-${kind}-${row.id}`}
              className="border-border flex-row items-center border-b"
            >
              <Pressable
                role="button"
                accessibilityLabel={`Edit ${row.label}`}
                accessibilityHint="Opens the edit sheet"
                onPress={() => onEdit(row)}
                pressRetentionOffset={16}
                className="active:bg-accent min-h-11 min-w-0 flex-1 flex-row items-center gap-3 px-4 py-3"
              >
                <View className="min-w-0 flex-1 gap-1">
                  <Text className="leading-6">{row.label}</Text>
                  <Text variant="monoSm" className="text-muted-foreground">
                    {designCount(row.usage)}
                  </Text>
                </View>
              </Pressable>
              <View className="pr-2">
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
            </View>
          ))
        )}

        <AddRow label={addLabel} onPress={onAdd} />
      </ListGroup>
    </View>
  );
}

/**
 * Categories and collections, reached from the Library's gear menu. Two
 * sections list the live entries alphabetically with how many Designs use each;
 * each section adds an entry through the shared new-entry sheet, a row's body
 * opens the edit sheet, and a row's trash control asks before it removes the
 * entry. Removing is a soft delete: the entry leaves every picker, while every
 * Design that already chose it keeps rendering its name. A rename goes through
 * the route's composed write, which changes the entry and rebuilds every Design
 * that names it in one transaction. The list's decisions — which sheet is open,
 * the edit draft, and what the delete question is about — live in its reducer;
 * this component renders them.
 */
export function TaxonomyScreen({ renameEntry }: { renameEntry: RenameEntry }) {
  const { categories, collections, error, status } = useTaxonomyManagement();
  const [state, send] = useTaxonomyList(renameEntry);

  const categoryRows: TaxonomyRow[] = categories.map((category) => ({
    id: category.id,
    label: category.name,
    name: category.name,
    year: null,
    usage: category.usage,
  }));
  const collectionRows: TaxonomyRow[] = collections.map((collection) => ({
    id: collection.id,
    label: taxonomyLabel(collection),
    name: collection.name,
    year: collection.year,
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
              onEdit={(row) =>
                send({
                  type: "edit-requested",
                  kind: "category",
                  id: row.id,
                  name: row.name,
                  year: row.year,
                })
              }
              onDelete={(id) => send({ type: "delete-requested", kind: "category", id })}
            />

            <TaxonomySection
              kind="collection"
              title="Collections"
              addLabel="New collection"
              rows={collectionRows}
              onAdd={() => send({ type: "new-entry-opened", kind: "collection" })}
              onEdit={(row) =>
                send({
                  type: "edit-requested",
                  kind: "collection",
                  id: row.id,
                  name: row.name,
                  year: row.year,
                })
              }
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

      <Sheet open={state.editing !== null} onClose={() => send({ type: "edit-dismissed" })}>
        {state.editing ? (
          <EditEntryForm
            kind={state.editing.kind}
            name={state.editing.name}
            year={state.editing.year}
            error={state.editing.error}
            onNameChange={(name) => send({ type: "edit-name-changed", name })}
            onYearChange={(year) => send({ type: "edit-year-changed", year })}
            onSave={() => send({ type: "edit-save-pressed" })}
            onClose={() => send({ type: "edit-dismissed" })}
          />
        ) : null}
      </Sheet>

      {confirming && confirmingRow ? (
        <ConfirmSheet
          open
          testID="delete-taxonomy-sheet"
          title={`Delete ${confirming.kind}?`}
          closeLabel={`Close delete ${confirming.kind}`}
          confirmLabel={confirming.kind === "category" ? "Delete category" : "Delete collection"}
          onCancel={() => send({ type: "delete-dismissed" })}
          onConfirm={() => send({ type: "delete-confirmed" })}
        >
          {usageSentence(confirmingRow.label, confirmingRow.usage)}
        </ConfirmSheet>
      ) : null}
    </SafeAreaView>
  );
}
