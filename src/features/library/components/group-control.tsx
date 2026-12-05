import { ChevronDown } from "lucide-react-native";
import { View } from "react-native";
import { GROUPINGS, type Grouping } from "@/features/settings";
import { Button } from "@/shared/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";
import { Icon } from "@/shared/components/ui/icon";
import { Text } from "@/shared/components/ui/text";

/** The two grouping choices, written as the Owner reads them. */
const GROUPING_LABELS: Record<Grouping, string> = {
  "per-design": "Design",
  "per-collection": "Collection",
};

/**
 * The Library's header control: one outlined button labelled Group, showing how
 * the grid is arranged, that opens the menu holding the Group by radio. The
 * label sits above the value so the control still names its job after the value
 * changes from Design to the longer Collection. Grouping is a stored
 * preference; the Library has one view.
 */
export function GroupControl({
  grouping,
  onGroupingChange,
}: {
  grouping: Grouping;
  onGroupingChange: (grouping: Grouping) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          size="default"
          variant="outline"
          accessibilityLabel={`Group: ${GROUPING_LABELS[grouping]}`}
          accessibilityHint="Opens the grouping choices"
          className="h-auto min-h-12 flex-col items-start justify-center gap-0.5 px-4 py-1 sm:h-auto"
        >
          <Text className="text-muted-foreground text-xs font-normal leading-4">Group</Text>
          <View className="flex-row items-center gap-2">
            <Text>{GROUPING_LABELS[grouping]}</Text>
            <Icon as={ChevronDown} className="size-4" />
          </View>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-56">
        <DropdownMenuLabel>Group by</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={grouping}
          onValueChange={(value) => {
            const next = GROUPINGS.find((choice) => choice === value);

            if (next) onGroupingChange(next);
          }}
        >
          {GROUPINGS.map((option) => (
            <DropdownMenuRadioItem key={option} value={option} textValue={GROUPING_LABELS[option]}>
              <Text>{GROUPING_LABELS[option]}</Text>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
