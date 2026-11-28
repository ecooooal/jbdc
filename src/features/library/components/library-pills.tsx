import { X } from "lucide-react-native";
import { View } from "react-native";
import { Hairline } from "@/shared/components/list-group";
import { Button } from "@/shared/components/ui/button";
import { Icon } from "@/shared/components/ui/icon";
import { Text } from "@/shared/components/ui/text";
import type { LibraryPill, LibraryPillFacet } from "../lib/library-screen-reducer";

/** The word that names each active filter before its value. */
const FACET_LABELS: Record<LibraryPillFacet, string> = {
  query: "Search",
  status: "Status",
  collection: "Collection",
  material: "Material",
};

/** What a pill's X promises the screen reader. */
const CLEAR_LABELS: Record<LibraryPillFacet, string> = {
  query: "Clear search",
  status: "Clear status filter",
  collection: "Clear collection filter",
  material: "Clear material filter",
};

/**
 * The active filter, read back under the control band: one wrapping row of
 * pills. Each pill names one value (`Status · Rejected`) or counts several
 * (`Status · 3`), its body opens the sheet that owns the facet, and its X resets
 * only that facet. The row exists only while the filter differs from its
 * default, so the default four Statuses show no pill. Nothing is stored here —
 * the pills arrive derived from the filter.
 */
export function LibraryPills({
  pills,
  onPress,
  onClear,
}: {
  pills: readonly LibraryPill[];
  onPress: (pill: LibraryPill) => void;
  onClear: (pill: LibraryPill) => void;
}) {
  return (
    <View testID="library-pills" className="mt-3 flex-row flex-wrap items-center gap-2">
      {pills.map((pill) => {
        const value = `${FACET_LABELS[pill.kind]} · ${pill.kind === "query" ? pill.text : pill.value}`;

        return (
          <View
            key={pill.kind}
            className="border-border bg-background max-w-full flex-row items-stretch overflow-hidden rounded-full border"
          >
            <Button
              variant="ghost"
              accessibilityLabel={value}
              accessibilityHint={
                pill.kind === "query" ? "Opens the search sheet" : "Opens the filter sheet"
              }
              className="h-auto min-h-11 min-w-0 flex-1 rounded-none px-3 py-1.5 sm:h-auto"
              onPress={() => onPress(pill)}
            >
              <Text variant="labelSm">{value}</Text>
            </Button>
            <Hairline vertical />
            <Button
              size="icon"
              variant="ghost"
              accessibilityLabel={CLEAR_LABELS[pill.kind]}
              className="h-auto min-h-11 w-10 rounded-none sm:h-auto sm:min-h-11 sm:w-10"
              onPress={() => onClear(pill)}
            >
              <Icon as={X} className="size-4" />
            </Button>
          </View>
        );
      })}
    </View>
  );
}
