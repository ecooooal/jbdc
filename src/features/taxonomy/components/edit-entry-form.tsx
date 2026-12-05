import { Keyboard } from "react-native";
import { FieldError } from "@/shared/components/field-error";
import { SheetBody, SheetFooter } from "@/shared/components/sheet";
import { SheetHeader } from "@/shared/components/sheet-header";
import { Button } from "@/shared/components/ui/button";
import { Text } from "@/shared/components/ui/text";
import { EntryFields } from "./entry-fields";

/**
 * The edit sheet for one Category or Collection: its name and, for a
 * Collection, its year, prefilled from the row. The list keeps the draft and
 * the refusal; this form reports both fields and the Save gesture, and the
 * route's composed write performs the rename. It is the new-entry form's
 * sibling and shares its field block.
 */
export function EditEntryForm({
  kind,
  name,
  year,
  error,
  onNameChange,
  onYearChange,
  onSave,
  onClose,
}: {
  kind: "category" | "collection";
  name: string;
  year: string;
  error: string | null;
  onNameChange: (name: string) => void;
  onYearChange: (year: string) => void;
  onSave: () => void;
  onClose: () => void;
}) {
  function save(): void {
    Keyboard.dismiss();
    onSave();
  }

  function close(): void {
    Keyboard.dismiss();
    onClose();
  }

  return (
    <SheetBody testID={`edit-${kind}-sheet`} scroll>
      <SheetHeader title={`Edit ${kind}`} closeLabel={`Close edit ${kind}`} onClose={close} />

      <EntryFields
        kind={kind}
        surface="edit"
        name={name}
        year={year}
        onNameChange={onNameChange}
        onYearChange={onYearChange}
        onSubmit={save}
      />

      {error ? <FieldError message={error} /> : null}

      <SheetFooter>
        <Button size="sm" variant="ghost" onPress={close}>
          <Text>Cancel</Text>
        </Button>
        <Button size="sm" onPress={save}>
          <Text>Save</Text>
        </Button>
      </SheetFooter>
    </SheetBody>
  );
}
