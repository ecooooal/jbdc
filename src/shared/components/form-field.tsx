import type { ReactNode } from "react";
import { View } from "react-native";
import { TermMark, type Term } from "@/shared/components/term-mark";
import { Text } from "@/shared/components/ui/text";

/**
 * A labelled section on a design form: the field's name in the muted label
 * voice, eight points above the control it names so the pair reads as one
 * group. The label carries no line-height squeeze — at 14px it needs the
 * label role's leading to stay legible when the system text size grows.
 *
 * A field that asks for one of the Owner's own lists may lead its label with
 * that term's mark, six points before the name: the two taxonomy pickers look
 * identical in a form, and the mark is what tells Category from Collection
 * before the value is read.
 */
export function FormField({
  label,
  mark,
  children,
}: {
  label: string;
  mark?: Term;
  children: ReactNode;
}) {
  return (
    <View className="gap-2">
      <View className="flex-row items-center gap-1.5">
        {mark ? <TermMark term={mark} size="sm" /> : null}
        <Text variant="muted" className="font-medium">
          {label}
        </Text>
      </View>
      {children}
    </View>
  );
}
