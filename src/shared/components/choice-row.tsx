import { Check } from "lucide-react-native";
import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import Animated, { interpolateColor, useAnimatedStyle } from "react-native-reanimated";
import { Icon } from "@/shared/components/ui/icon";
import { useChosenFill } from "@/shared/hooks/use-chosen-fill";
import { usePressFeedback } from "@/shared/hooks/use-press-feedback";
import { useTokenColor } from "@/shared/hooks/use-token-color";
import { cn } from "@/shared/lib/utils";

/** One row's rhythm: the 44pt target, the gutter, and the trailing mark's column. */
const ROW = "flex min-h-11 flex-row items-center gap-3 px-4 py-3";

/** The box's own corners, carried by the row's wash and its chosen fill. */
const EDGE_FIRST = "rounded-t-xl";
const EDGE_LAST = "rounded-b-xl";

/**
 * One row of a bounded choice list — a choice sheet's options, the status
 * sheet's Statuses, and the filter sheet's facets. Chosen, it takes the Deep
 * Wood fill under Unbleached Paper ink and turns the fill up inside the state
 * beat; a multiple choice adds the trailing check, a single choice changes only
 * its ink and weight. The whole row dips on the press while the Kraft wash
 * arrives, and keeps its rounded corners where it meets the box's edge.
 *
 * The row keeps its own role: a multiple choice is a checkbox with a checked
 * state, a single choice a button with a selected state. `quiet` sets an
 * unchosen row in the muted voice — the row that names an absence.
 */
export function ChoiceRow({
  label,
  selected,
  selection = "single",
  mark = "none",
  divided = false,
  first = false,
  last = false,
  quiet = false,
  expanded,
  tinted = false,
  emphasized = false,
  trailing,
  onPress,
  testID,
  className,
  children,
}: {
  /** The row's accessible name, and its text unless `children` supplies it. */
  label: string;
  selected: boolean;
  /** A checkbox that can hold several values, or a button that holds one. */
  selection?: "single" | "multiple";
  /** The trailing mark a multiple choice uses; a single choice usually has none. */
  mark?: "check" | "none";
  divided?: boolean;
  first?: boolean;
  last?: boolean;
  /** The row names an absence until it is chosen; it reads in the muted voice. */
  quiet?: boolean;
  /** A disclosure row: announces whether it is expanded. */
  expanded?: boolean;
  /** A disclosure row that holds the Kraft tint while it is open. */
  tinted?: boolean;
  /** The row's label stays medium while another state (such as expanded) holds it. */
  emphasized?: boolean;
  /** A mark that replaces `mark`, such as a disclosure chevron. */
  trailing?: ReactNode;
  onPress: () => void;
  testID?: string;
  className?: string;
  /** Draws the label itself, so a surface can tone or compose its own value. */
  children?: ReactNode;
}) {
  const fill = useChosenFill(selected);
  const press = usePressFeedback();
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

  const edges = cn(first && EDGE_FIRST, last && EDGE_LAST);

  return (
    <Pressable
      testID={testID}
      role={selection === "multiple" ? "checkbox" : "button"}
      accessibilityLabel={label}
      accessibilityState={
        selection === "multiple"
          ? { checked: selected }
          : { selected, ...(expanded === undefined ? {} : { expanded }) }
      }
      onPress={onPress}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      pressRetentionOffset={16}
      className={cn("min-h-11", divided && "border-border border-t", className)}
    >
      <Animated.View
        style={press.dip}
        className={cn(ROW, edges, tinted && !selected && "bg-accent")}
      >
        <Animated.View
          pointerEvents="none"
          style={fillStyle}
          className={cn("bg-selection absolute inset-0", edges)}
        />
        <Animated.View
          pointerEvents="none"
          style={press.wash}
          className={cn("absolute inset-0", selected ? "bg-foreground/10" : "bg-accent", edges)}
        />
        {children ?? (
          <Animated.Text
            className={cn(
              "flex-1 font-sans text-base",
              (selected || emphasized) && "font-medium",
              !selected && quiet && "text-muted-foreground",
            )}
            style={inkStyle}
            numberOfLines={2}
          >
            {label}
          </Animated.Text>
        )}
        {trailing ?? (
          <View className="w-4 items-center">
            {mark === "check" ? (
              <Animated.View style={checkStyle}>
                <Icon as={Check} aria-hidden className="text-selection-foreground size-4" />
              </Animated.View>
            ) : null}
          </View>
        )}
      </Animated.View>
    </Pressable>
  );
}
