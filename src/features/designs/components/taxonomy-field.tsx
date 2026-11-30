import type { ReactNode } from "react";
import { FormField } from "@/shared/components/form-field";
import type { Term } from "@/shared/components/term-mark";
import { ChoiceSheet } from "./choice-sheet";
import { TaxonomyPartText } from "./taxonomy-parts";

/**
 * One Taxonomy list as a form reads it: the field's name, the picker's shell,
 * and whatever the surface places beneath it — Edit's refusal, or the create
 * form's "New category" action. Both screens compose their Category and
 * Collection this way, so a list is picked identically whether the owner is
 * creating a Design or editing one. The field's mark is the list's own, so the
 * two pickers are told apart before either value is read.
 */
export function TaxonomyField<T extends { id: string; name: string; removed?: boolean }>({
  label,
  mark,
  placeholder,
  value,
  items,
  disabled,
  error,
  children,
  onSelect,
}: {
  /** The field's name: the trigger's label and the choice sheet's title. */
  label: string;
  /** The term this list is, for the mark beside its name. */
  mark: Term;
  placeholder: string;
  value: T | null;
  items: T[];
  disabled: boolean;
  /** The surface's refusal for this field, when it has one. */
  error?: ReactNode;
  /** The surface's own action beneath the picker, such as "New category". */
  children?: ReactNode;
  onSelect: (item: T | null) => void;
}) {
  return (
    <FormField label={label} mark={mark}>
      <ChoiceSheet
        label={label}
        placeholder={placeholder}
        value={value}
        items={items}
        disabled={disabled}
        renderLabel={(item, chosen) => (
          <TaxonomyPartText
            chosen={chosen}
            className="flex-1"
            numberOfLines={2}
            part={{ label: item.name, removed: item.removed ?? false }}
          />
        )}
        onSelect={onSelect}
      />
      {children}
      {error}
    </FormField>
  );
}
