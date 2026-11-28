import type { ReactNode } from "react";
import { FormField } from "@/shared/components/form-field";
import { ChoiceSheet } from "./choice-sheet";
import { TaxonomyPartText } from "./taxonomy-parts";

/**
 * One Taxonomy list as a form reads it: the field's name, the picker's shell,
 * and whatever the surface places beneath it — Edit's refusal, or the create
 * form's "New category" action. Both screens compose their Category and
 * Collection this way, so a list is picked identically whether the owner is
 * creating a Design or editing one.
 */
export function TaxonomyField<T extends { id: string; name: string; removed?: boolean }>({
  label,
  placeholder,
  value,
  items,
  disabled,
  itemLabel = (item) => item.name,
  error,
  children,
  onSelect,
}: {
  /** The field's name: the trigger's label and the choice sheet's title. */
  label: string;
  placeholder: string;
  value: T | null;
  items: T[];
  disabled: boolean;
  itemLabel?: (item: T) => string;
  /** The surface's refusal for this field, when it has one. */
  error?: ReactNode;
  /** The surface's own action beneath the picker, such as "New category". */
  children?: ReactNode;
  onSelect: (item: T | null) => void;
}) {
  return (
    <FormField label={label}>
      <ChoiceSheet
        label={label}
        placeholder={placeholder}
        value={value}
        items={items}
        disabled={disabled}
        itemLabel={itemLabel}
        renderLabel={(item, chosen) => (
          <TaxonomyPartText
            chosen={chosen}
            className="flex-1"
            numberOfLines={2}
            part={{ label: itemLabel(item), removed: item.removed ?? false }}
          />
        )}
        onSelect={onSelect}
      />
      {children}
      {error}
    </FormField>
  );
}
