import { View } from "react-native";
import { ListGroup } from "@/shared/components/list-group";

/**
 * The Edit screen's loading frame while its Design reads: the hero's blocks,
 * Status pill, section trough and one section's rows in muted tone, so nothing
 * moves when the Design lands. It stays still — nothing here announces itself,
 * and the world's one loop is the drafting thread — and it names the wait once
 * for assistive technology. The dictation dock is not part of it; the dock
 * makes its own arrival only after the fields are there.
 */
export function EditLoading() {
  return (
    <View
      testID="edit-loading"
      accessible
      accessibilityLabel="Loading design"
      accessibilityState={{ busy: true }}
      className="flex-1 gap-6 overflow-hidden px-6 pt-2"
    >
      <View>
        <View testID="edit-loading-name">
          <View className="bg-muted mb-2 h-5 w-16 rounded-sm" />
          <View className="border-border rounded-md border p-4">
            <View className="bg-muted h-8 w-3/5 rounded-sm" />
          </View>
        </View>

        <View testID="edit-loading-status" className="bg-muted mt-2 h-6 w-16 rounded-full" />

        <View testID="edit-loading-taxonomy">
          <View className="bg-muted mt-3 mb-2 h-5 w-40 rounded-sm" />
          <View className="border-border rounded-md border p-4">
            <View className="bg-muted h-6 w-2/3 rounded-sm" />
          </View>
        </View>

        <View testID="edit-loading-description">
          <View className="bg-muted mt-4 mb-2 h-5 w-20 rounded-sm" />
          <View className="border-border flex gap-1 rounded-md border p-4">
            <View className="bg-muted h-6 w-full rounded-sm" />
            <View className="bg-muted h-6 w-4/5 rounded-sm" />
          </View>
        </View>
      </View>

      <View className="gap-4">
        <View
          testID="edit-loading-tabs"
          className="bg-muted flex w-full flex-row items-center rounded-xl p-1"
        >
          <View className="min-h-14 flex-1 items-center justify-center gap-1 rounded-lg px-2 py-1">
            <View className="bg-background h-3.5 w-3.5 rounded-sm" />
            <View className="bg-background h-3.5 w-16 rounded-sm" />
          </View>
          <View className="min-h-14 flex-1 items-center justify-center gap-1 rounded-lg px-2 py-1">
            <View className="bg-background h-3.5 w-3.5 rounded-sm" />
            <View className="bg-background h-3.5 w-16 rounded-sm" />
          </View>
        </View>

        <ListGroup testID="edit-loading-rows">
          {[0, 1, 2].map((row) => (
            <View
              key={row}
              className="flex-row items-center justify-between gap-4 border-b border-border px-4 py-3 last:border-b-0"
            >
              <View className="bg-muted h-6 w-24 rounded-sm" />
              <View className="bg-muted h-6 w-20 rounded-sm" />
            </View>
          ))}
        </ListGroup>
      </View>
    </View>
  );
}
