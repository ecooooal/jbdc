import { Plus, type LucideIcon } from "lucide-react-native";
import { Pressable, View, type StyleProp, type ViewStyle } from "react-native";
import { Button } from "@/shared/components/ui/button";
import { Icon } from "@/shared/components/ui/icon";
import { Text } from "@/shared/components/ui/text";
import { cn } from "@/shared/lib/utils";

/**
 * A page with nothing in it yet: one quiet title, the sentence that explains
 * the absence, and the one action that fills it. The block is centred in the
 * room the surface gives it, so an empty Library and an empty Trash read as the
 * same kind of place — not as an error.
 */
export function EmptyState({
  testID,
  title,
  body,
  action,
  className,
  style,
}: {
  testID?: string;
  title: string;
  body: string;
  action: { label: string; onPress: () => void; icon?: LucideIcon };
  className?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const ActionIcon = action.icon;

  return (
    <View
      testID={testID}
      style={style}
      className={cn("flex-1 items-center justify-center gap-5 pb-16", className)}
    >
      <View className="items-center gap-2">
        <Text variant="h4">{title}</Text>
        <Text variant="muted" className="text-center">
          {body}
        </Text>
      </View>
      <Button onPress={action.onPress}>
        {ActionIcon ? <Icon as={ActionIcon} /> : null}
        <Text>{action.label}</Text>
      </Button>
    </View>
  );
}

/**
 * One quiet line where a list has nothing to show: the sentence that names the
 * absence, in the muted voice. In a row it carries the list's gutter, and
 * `divided` draws the Thread Line under it when another row follows. Outside a
 * box it reads as plain prose.
 */
export function EmptyLine({
  children,
  divided = false,
  row = true,
  className,
}: {
  children: string;
  divided?: boolean;
  /** True inside a list box, where the line takes the row's gutter. */
  row?: boolean;
  className?: string;
}) {
  return (
    <Text
      variant="muted"
      className={cn(row && "px-4 py-3", divided && "border-border border-b", className)}
    >
      {children}
    </Text>
  );
}

/**
 * The last row of an editable list: a muted plus and the words that add one,
 * taking the same row and press wash as the rows above. The surface owns the
 * gesture; the row only names it.
 */
export function AddRow({
  label,
  accessibilityLabel = label,
  onPress,
  className,
}: {
  label: string;
  accessibilityLabel?: string;
  onPress: () => void;
  className?: string;
}) {
  return (
    <Pressable
      role="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      className={cn("active:bg-accent flex-row items-center gap-2 px-4 py-3", className)}
    >
      <Icon as={Plus} className="text-muted-foreground size-4" />
      <Text>{label}</Text>
    </Pressable>
  );
}
