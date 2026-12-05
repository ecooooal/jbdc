import { View, type StyleProp, type ViewStyle } from "react-native";
import type { ReactNode } from "react";
import { cn } from "@/shared/lib/utils";

/**
 * The one bounded list on paper: a Thread Line box with square corners outside
 * and rounded inside, so a row's wash and its chosen fill never paint a corner
 * past the plate. Rows inside divide themselves with a top hairline (the first
 * row carries none), which is what lets a list start and end flush with the
 * box's own edge.
 */
export function ListGroup({
  testID,
  className,
  style,
  children,
}: {
  testID?: string;
  className?: string;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}) {
  return (
    <View
      testID={testID}
      style={style}
      className={cn("border-border overflow-hidden rounded-xl border", className)}
    >
      {children}
    </View>
  );
}

/**
 * The Thread Line: the world's hairline, drawn as its own element where a
 * border would recalculate a box's size. Vertical hairlines stretch to their
 * row; horizontal ones take the width they are given.
 */
export function Hairline({
  vertical = false,
  className,
}: {
  vertical?: boolean;
  className?: string;
}) {
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className={cn(
        "bg-border",
        vertical ? "w-hairline self-stretch" : "h-hairline w-full",
        className,
      )}
    />
  );
}
