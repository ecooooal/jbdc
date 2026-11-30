import {
  DraftingCompass,
  Layers,
  Ruler,
  Scissors,
  Spool,
  type LucideIcon,
} from "lucide-react-native";
import { Icon } from "@/shared/components/ui/icon";
import { cn } from "@/shared/lib/utils";

/**
 * The mark each term keeps: the atelier's own tools, one per noun the Owner
 * manages. Category is the cut, a Collection is the stack of pieces that makes a
 * season, a Material is the thread on its spool, and the two sections are the
 * ruler that measures and the compass that sets the silhouette down. No glyph
 * here repeats a Status's mark.
 */
const TERM_MARKS = {
  category: Scissors,
  collection: Layers,
  material: Spool,
  specification: Ruler,
  "creative-direction": DraftingCompass,
} as const satisfies Record<string, LucideIcon>;

/** The nouns a mark can name, spelled as GLOSSARY.md spells them. */
export type Term = keyof typeof TERM_MARKS;

/** The two optical sizes: `md` for a line of prose or a title, `sm` for a form label. */
const SIZES = {
  sm: "size-3.5",
  md: "size-4",
} as const;

/**
 * The quiet mark a control sets beside a term's name. It is decoration: the
 * name always sits beside it, so the mark takes no accessible text, no Status
 * fill, and never a press of its own. Faded Thread at rest, and a caller may
 * hand it the selected ink last — Edit's filled segment does — since `className`
 * is merged after the tone.
 */
export function TermMark({
  term,
  size = "md",
  className,
}: {
  term: Term;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  return (
    <Icon
      as={TERM_MARKS[term]}
      aria-hidden
      className={cn(SIZES[size], "text-muted-foreground", className)}
    />
  );
}
