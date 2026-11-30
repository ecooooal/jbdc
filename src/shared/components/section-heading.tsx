import { View } from "react-native";
import { Hairline } from "@/shared/components/list-group";
import { TermMark, type Term } from "@/shared/components/term-mark";
import { Text } from "@/shared/components/ui/text";
import { cn } from "@/shared/lib/utils";

/**
 * A section's index line: its name, a Thread Line rule to the edge, and an
 * optional count of what sits below. The Library's Collection headers, the
 * filter sheet's facets, and Detail's Material block all read this way, so one
 * screen's sections look like every other screen's.
 *
 * `small` is the micro-label a list of lists uses; `body` is the same line at
 * reading size, for a block inside a page. `muted` keeps the name in Faded
 * Thread, the index voice; `ink` gives it the page's own ink for a block that
 * leads its section. A line that names a term the Owner manages may lead with
 * that term's mark, eight points before the name, so the filter's Collection and
 * Material read as the same two nouns their pickers use.
 */
export function SectionHeading({
  label,
  count,
  mark,
  size = "small",
  tone = "muted",
  className,
}: {
  label: string;
  count?: number;
  /** The term this line names, when it names one the Owner manages. */
  mark?: Term;
  size?: "small" | "body";
  tone?: "muted" | "ink";
  className?: string;
}) {
  return (
    <View className={cn("flex-row items-center gap-3", className)}>
      <View className="flex-row items-center gap-2">
        {mark ? (
          <TermMark term={mark} className={tone === "ink" ? "text-foreground" : undefined} />
        ) : null}
        <Text
          role="heading"
          variant={size === "small" ? "labelSm" : "label"}
          className={cn(tone === "muted" && "text-muted-foreground")}
        >
          {label}
        </Text>
      </View>
      <Hairline className="flex-1" />
      {count === undefined ? null : (
        <Text variant="monoSm" className="text-muted-foreground">
          {count}
        </Text>
      )}
    </View>
  );
}
