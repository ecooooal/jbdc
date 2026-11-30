import { Keyboard } from "react-native";
import { useDatabase } from "@/features/database/react";
import { createMaterial, MATERIAL_NAME_MAX_LENGTH } from "@/features/materials";
import { FieldError } from "@/shared/components/field-error";
import { SheetBody, SheetFooter } from "@/shared/components/sheet";
import { SheetHeader } from "@/shared/components/sheet-header";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Text } from "@/shared/components/ui/text";
import { type InlineCreationEvent, type InlineCreationState } from "../lib/inline-creation-reducer";

/**
 * The New material sheet's body: one name field, focused when the sheet opens,
 * and Return submits it. The write answers stored or refused: a stored Material
 * is selected on the Add material sheet below and this sheet closes, while a
 * refusal stays here with the name the owner typed and the write's sentence.
 * Cancel and the header's Close return to Add material with its Material,
 * colour, and role untouched.
 */
export function NewMaterialForm({
  inline,
  onFact,
}: {
  inline: InlineCreationState;
  onFact: (fact: InlineCreationEvent) => void;
}) {
  const database = useDatabase();

  function create(): void {
    // The field is about to leave on success; a refusal keeps the sheet and the
    // name, with the message where the keys were.
    Keyboard.dismiss();
    const result = createMaterial(database, { name: inline.name });

    onFact(
      result.kind === "stored"
        ? { type: "created", id: result.material.id }
        : { type: "refused", message: result.message },
    );
  }

  function close(): void {
    Keyboard.dismiss();
    onFact({ type: "closed" });
  }

  return (
    <SheetBody testID="new-material-sheet" scroll>
      <SheetHeader title="New material" closeLabel="Close new material" onClose={close} />

      <Input
        value={inline.name}
        onChangeText={(name) => onFact({ type: "name-changed", name })}
        onSubmitEditing={create}
        placeholder="Name"
        maxLength={MATERIAL_NAME_MAX_LENGTH}
        autoFocus
        accessibilityLabel="New material name"
      />

      {inline.error ? <FieldError message={inline.error} /> : null}

      <SheetFooter>
        <Button size="sm" variant="ghost" onPress={close}>
          <Text>Cancel</Text>
        </Button>
        <Button size="sm" onPress={create}>
          <Text>Add to list</Text>
        </Button>
      </SheetFooter>
    </SheetBody>
  );
}
