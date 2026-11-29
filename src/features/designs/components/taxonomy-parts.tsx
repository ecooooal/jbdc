import { Text } from "@/shared/components/ui/text";
import { cn } from "@/shared/lib/utils";
import {
  TAXONOMY_SEPARATOR,
  type TaxonomyPart,
  type TaxonomySentence,
} from "../lib/taxonomy-selection";

/**
 * One labelled part of the taxonomy sentence: its label, read in the muted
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
 * Edit's identity row: the sentence the selector returned, its parts inked and
 * its text owned by the same result. The accessibility value reads the text
 * and the visible row draws the parts, so the two cannot disagree.
 */
export function TaxonomyParts({ sentence }: { sentence: TaxonomySentence }) {
  if (!sentence.parts) {
    return (
      <Text variant="muted" className="flex-1">
        {sentence.text}
      </Text>
    );
  }

  return (
    <Text className="flex-1 leading-6">
      <TaxonomyPartText part={sentence.parts[0]} />
      {TAXONOMY_SEPARATOR}
      <TaxonomyPartText part={sentence.parts[1]} />
    </Text>
  );
}
