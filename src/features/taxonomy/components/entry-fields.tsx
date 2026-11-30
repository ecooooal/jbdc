import { FormField } from "@/shared/components/form-field";
import { Input } from "@/shared/components/ui/input";
import { TAXONOMY_NAME_MAX_LENGTH } from "../lib/records";

/**
 * The name field and, for a Collection, its optional year: the block the
 * new-entry and edit sheets share. The sheet owns the draft and what a submit
 * does; these fields only report what the Owner typed.
 */
export function EntryFields({
  kind,
  surface,
  name,
  year,
  onNameChange,
  onYearChange,
  onSubmit,
}: {
  kind: "category" | "collection";
  /** Which sheet the fields sit in; it names them for a screen reader. */
  surface: "new" | "edit";
  name: string;
  year: string;
  onNameChange: (name: string) => void;
  onYearChange: (year: string) => void;
  onSubmit: () => void;
}) {
  const prefix = surface === "new" ? "New" : "Edit";

  return (
    <>
      <FormField label="Name">
        <Input
          value={name}
          onChangeText={onNameChange}
          onSubmitEditing={onSubmit}
          placeholder={kind === "category" ? "Knitwear" : "Spring 2027"}
          maxLength={TAXONOMY_NAME_MAX_LENGTH}
          returnKeyType="done"
          autoFocus
          accessibilityLabel={`${prefix} ${kind} name`}
        />
      </FormField>

      {kind === "collection" ? (
        <FormField label="Year">
          <Input
            value={year}
            onChangeText={onYearChange}
            placeholder="Optional"
            keyboardType="number-pad"
            returnKeyType="done"
            accessibilityLabel={`${prefix} collection year`}
          />
        </FormField>
      ) : null}
    </>
  );
}
