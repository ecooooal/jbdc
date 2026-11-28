import { Text } from "@/shared/components/ui/text";
import { cn } from "@/shared/lib/utils";
import {
  TAXONOMY_SEPARATOR,
  taxonomyParts,
  taxonomySummary,
  type TaxonomyPart,
  type TaxonomySelection,
} from "../lib/edit-design-reducer";

/**
 * One labelled part of Edit's taxonomy sentence: its label, read in the muted
 * voice when the part's row was removed. `chosen` styles the choice sheet's
 * selected row, which keeps the selection ink unless the part was removed.
 */
export function TaxonomyPartText({
  part,
  chosen = false,
  className,
  numberOfLines,
}: {
  part: TaxonomyPart;
  chosen?: boolean;
  className?: string;
  numberOfLines?: number;
}) {
  if (part.removed) {
    return (
      <Text variant="muted" className={className} numberOfLines={numberOfLines}>
        {part.label}
      </Text>
    );
  }

  return (
    <Text
      className={cn(className, chosen && "text-selection-foreground font-medium")}
      numberOfLines={numberOfLines}
    >
      {part.label}
    </Text>
  );
}

/**
 * Edit's identity row: the pair of labelled parts as one sentence. The
 * fallbacks, empty sentence, and separator come from the visit's helpers, so
 * the accessibility value and the visible row cannot disagree.
 */
export function TaxonomyParts({
  category,
  collection,
}: {
  category: TaxonomySelection;
  collection: TaxonomySelection;
}) {
  const parts = taxonomyParts(category, collection);

  if (!parts) {
    return (
      <Text variant="muted" className="flex-1">
        {taxonomySummary(category, collection)}
      </Text>
    );
  }

  return (
    <Text className="flex-1 leading-6">
      <TaxonomyPartText part={parts[0]} />
      {TAXONOMY_SEPARATOR}
      <TaxonomyPartText part={parts[1]} />
    </Text>
  );
}
