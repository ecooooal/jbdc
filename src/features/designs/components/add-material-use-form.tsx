import { Plus } from "lucide-react-native";
import { Keyboard } from "react-native";
import { useMaterials } from "@/features/materials/react";
import { FieldError } from "@/shared/components/field-error";
import { FormField } from "@/shared/components/form-field";
import { SheetBody, SheetFooter } from "@/shared/components/sheet";
import { SheetHeader } from "@/shared/components/sheet-header";
import { Button } from "@/shared/components/ui/button";
import { Icon } from "@/shared/components/ui/icon";
import { Input } from "@/shared/components/ui/input";
import { Text } from "@/shared/components/ui/text";
import { canAddMaterialUse, type AddMaterialUseState } from "../lib/add-material-use-reducer";
import type { EditDesignGesture } from "../lib/edit-design-reducer";
import { ChoiceSheet } from "./choice-sheet";
import { MaterialUseRolePicker } from "./material-use-role-picker";
import { ReadError } from "./read-error";

/**
 * The Add material sheet's body. Material and role are chosen; the colour is
 * typed; Add to design declares the visit's one write and leaves the sheet open
 * only if the write refuses the use. Cancel and the header's Close discard
 * the unconfirmed use, because neither confirms a write.
 *
 * The Material a new Material creates is selected by id at once, and the live
 * list feeds the picker, so its label appears as soon as the insert is observed.
 */
export function AddMaterialUseForm({
  state,
  send,
}: {
  state: AddMaterialUseState;
  send: (gesture: EditDesignGesture) => void;
}) {
  const { materials, error: materialsError, status } = useMaterials();
  const selectedMaterial = materials.find((material) => material.id === state.materialId) ?? null;
  const canAdd = canAddMaterialUse(state);

  function close(): void {
    Keyboard.dismiss();
    send({ type: "material-use-panel-fact", fact: { type: "closed" } });
  }

  /**
   * The keys go before the write: on a completed add the sheet leaves, and on a
   * refusal the error now sits where the keyboard would have covered it.
   */
  function addToDesign(): void {
    Keyboard.dismiss();
    send({ type: "material-use-add-confirmed" });
  }

  return (
    <SheetBody testID="add-material-sheet" scroll>
      <SheetHeader title="Add material" closeLabel="Close add material" onClose={close} />

      <FormField label="Material">
        <ChoiceSheet
          label="Material"
          placeholder="No material"
          value={selectedMaterial}
          items={materials}
          disabled={status !== "ready"}
          onSelect={(material) =>
            send({
              type: "material-use-panel-fact",
              fact: { type: "material-chosen", materialId: material?.id ?? null },
            })
          }
        />
        <Button
          size="sm"
          variant="ghost"
          className="self-start"
          onPress={() => send({ type: "material-use-inline-fact", fact: { type: "opened" } })}
        >
          <Icon as={Plus} />
          <Text>New material</Text>
        </Button>
      </FormField>

      <FormField label="Colour">
        <Input
          value={state.colour}
          onChangeText={(colour) =>
            send({ type: "material-use-panel-fact", fact: { type: "colour-changed", colour } })
          }
          placeholder="Ivory"
          autoFocus={state.materialId !== null}
          accessibilityLabel="Colour"
        />
      </FormField>

      <FormField label="Role">
        <MaterialUseRolePicker
          value={state.role}
          onChange={(role) =>
            send({ type: "material-use-panel-fact", fact: { type: "role-chosen", role } })
          }
        />
      </FormField>

      {materialsError ? (
        <ReadError message="The Material list could not be loaded." error={materialsError} />
      ) : null}
      {state.error ? <FieldError message={state.error} /> : null}

      <SheetFooter>
        <Button size="sm" variant="ghost" onPress={close}>
          <Text>Cancel</Text>
        </Button>
        <Button size="sm" disabled={!canAdd} onPress={addToDesign}>
          <Text>Add to design</Text>
        </Button>
      </SheetFooter>
    </SheetBody>
  );
}
