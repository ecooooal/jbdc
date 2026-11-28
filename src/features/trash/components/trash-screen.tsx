import { router } from "expo-router";
import { ChevronLeft, Trash2 } from "lucide-react-native";
import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ConfirmSheet } from "@/shared/components/confirm-sheet";
import { EmptyState } from "@/shared/components/empty-state";
import { Button } from "@/shared/components/ui/button";
import { Icon } from "@/shared/components/ui/icon";
import { Text } from "@/shared/components/ui/text";
import type { TrashedDesign } from "../lib/records";
import { formatTrashedDate } from "../lib/trash-date";
import { useTrashScreen } from "../lib/use-trash-screen";
import { useTrashedDesigns } from "../lib/use-trashed-designs";

/** The Category and Collection a removed Design kept, joined as one data line. */
function taxonomyLine(row: TrashedDesign): string | null {
  const parts = [row.category, row.collection].filter((part): part is string => Boolean(part));

  return parts.length > 0 ? parts.join(" · ") : null;
}

/**
 * One removed Design: its name in the title voice, the Category and Collection
 * it chose in the mono voice, and when it was trashed in mono-small, with the
 * one Restore action and the trash control at the trailing edge. The row is
 * plain — a hairline, not a card — because Trash is a list of what is gone, not
 * a shelf of covers.
 */
function TrashRow({
  row,
  onRestore,
  onDelete,
}: {
  row: TrashedDesign;
  onRestore: (designId: string) => void;
  onDelete: (designId: string) => void;
}) {
  const taxonomy = taxonomyLine(row);

  return (
    <View
      testID={`trash-row-${row.id}`}
      className="border-border flex-row items-center gap-3 border-b py-4"
    >
      <View className="min-w-0 flex-1 gap-1">
        <Text variant="h4" className="leading-tight">
          {row.name}
        </Text>
        {taxonomy ? (
          <Text variant="mono" className="text-muted-foreground">
            {taxonomy}
          </Text>
        ) : null}
        <Text variant="monoSm" className="text-muted-foreground">
          Trashed {formatTrashedDate(row.deletedAt)}
        </Text>
      </View>
      <Button size="sm" variant="ghost" onPress={() => onRestore(row.id)}>
        <Text>Restore</Text>
      </Button>
      <Button
        size="icon"
        variant="ghost"
        accessibilityLabel="Delete permanently"
        accessibilityHint="Opens the delete permanently question"
        hitSlop={4}
        onPress={() => onDelete(row.id)}
      >
        <Icon as={Trash2} className="text-muted-foreground size-4" />
      </Button>
    </View>
  );
}

/** An empty Trash: one quiet line, its support, and the way back to the Library. */
function TrashEmpty({ onViewLibrary }: { onViewLibrary: () => void }) {
  return (
    <EmptyState
      testID="trash-empty"
      title="Trash is empty"
      body="Designs you remove will appear here."
      action={{ label: "View the library", onPress: onViewLibrary }}
      className="px-6"
    />
  );
}

/**
 * Trash, reached from the Library's gear menu: every Design the Owner removed,
 * newest removal first, with the Category and Collection it kept and the day it
 * was trashed. Restore returns one to the top of the Library in one press; the
 * live read removes the row, so the screen never copies a row into its state.
 * The trash control asks one question before a purge, because a permanent
 * delete is the only path that destroys rows and files; Keep or a dismiss
 * writes nothing. There is no Cover, density, grouping, search, count, or bulk
 * action here, and no toast announces either write.
 */
export function TrashScreen() {
  const { designs, error, status } = useTrashedDesigns();
  const [state, send] = useTrashScreen();

  function dismissQuestion(): void {
    send({ type: "delete-dismissed" });
  }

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
          Trash
        </Text>
      </View>

      {error ? (
        <Text className="text-destructive px-6 pt-4">{error.message}</Text>
      ) : status === "loading" ? null : designs.length === 0 ? (
        <TrashEmpty onViewLibrary={() => router.dismissTo("/")} />
      ) : (
        <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
          <View className="px-6 pb-12 pt-2">
            {designs.map((row) => (
              <TrashRow
                key={row.id}
                row={row}
                onRestore={(designId) => send({ type: "restore-requested", designId })}
                onDelete={(designId) => send({ type: "delete-requested", designId })}
              />
            ))}
          </View>
        </ScrollView>
      )}

      <ConfirmSheet
        open={state.confirming !== null}
        testID="purge-sheet"
        title="Delete permanently?"
        closeLabel="Close delete permanently"
        confirmLabel="Delete permanently"
        confirmAccessibilityLabel="Delete this design permanently"
        onCancel={dismissQuestion}
        onConfirm={() => send({ type: "delete-confirmed" })}
      >
        This deletes the design, its History, and its images. This cannot be undone.
      </ConfirmSheet>
    </SafeAreaView>
  );
}
