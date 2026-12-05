import type { ReactNode } from "react";
import { Text } from "@/shared/components/ui/text";
import { Sheet, SheetBody, SheetFooter } from "./sheet";
import { SheetHeader } from "./sheet-header";
import { Button } from "@/shared/components/ui/button";

/**
 * The one destructive question the app asks: a title, the sentence that says
 * what the action destroys, and two ways out. Keep is the quiet ghost action;
 * the confirm is the one red button, and its accessible name can spell out the
 * object when the visible word would be ambiguous.
 *
 * The surface owns whether the sheet is open and what confirming means. Keep,
 * a dismiss, a drag, or Android's Back all report the same cancel fact, so a
 * question never writes by accident.
 */
export function ConfirmSheet({
  open,
  testID = "confirm-sheet",
  title,
  closeLabel,
  children,
  cancelLabel = "Keep",
  confirmLabel,
  confirmAccessibilityLabel,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  testID?: string;
  title: string;
  closeLabel: string;
  /** The sentence that says what confirming destroys. */
  children: ReactNode;
  cancelLabel?: string;
  confirmLabel: string;
  confirmAccessibilityLabel?: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Sheet open={open} onClose={onCancel}>
      {open ? (
        <SheetBody testID={testID} scroll>
          <SheetHeader title={title} closeLabel={closeLabel} onClose={onCancel} />
          <Text>{children}</Text>
          <SheetFooter>
            <Button size="sm" variant="ghost" onPress={onCancel}>
              <Text>{cancelLabel}</Text>
            </Button>
            <Button
              size="sm"
              variant="destructive"
              accessibilityLabel={confirmAccessibilityLabel}
              onPress={onConfirm}
            >
              <Text>{confirmLabel}</Text>
            </Button>
          </SheetFooter>
        </SheetBody>
      ) : null}
    </Sheet>
  );
}
