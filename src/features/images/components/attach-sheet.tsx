import { Camera, Images, type LucideIcon } from "lucide-react-native";
import { Pressable, View } from "react-native";
import { Sheet, SheetBody } from "@/shared/components/sheet";
import { SheetHeader } from "@/shared/components/sheet-header";
import { Icon } from "@/shared/components/ui/icon";
import { Text } from "@/shared/components/ui/text";
import type { AttachSheetState, GalleryFact } from "../lib/gallery-reducer";
import type { ImageSource } from "../lib/image-picker";
import { imageKindLabel } from "../lib/images";

/**
 * One tile of the sheet's two-column choice: its glyph in Faded Thread above the
 * source's name, on a plate of its own. Neither tile is chosen, so neither takes
 * the Deep Wood fill; a press dips the tile in Kraft instead. The tiles stretch
 * to the same height, so the longer name never leaves one shorter than the
 * other.
 */
const TILE =
  "flex-1 items-center justify-center gap-3 rounded-xl border border-border px-3 py-5 active:bg-accent";

/** The sources the gallery can attach from, in the order they are offered. */
const SOURCES: readonly { source: ImageSource; label: string; icon: LucideIcon }[] = [
  { source: "camera", label: "Take photo", icon: Camera },
  { source: "library", label: "Choose from library", icon: Images },
];

/**
 * The plus card's source sheet: the one place the owner says where an attach
 * comes from. Every sheet wears the shared plate, so the choice reads as part of
 * the gallery rather than a system alert laid over it — the title names the
 * stage the card sat on, and the two sources stand side by side as equal tiles,
 * each a whole target, so the choice is one glance and one press. The camera and
 * the library that follow are the system's own screens and keep the platform's
 * look; only this one question is drawn here.
 *
 * It keeps nothing: whether the sheet is open, and the stage it belongs to, live
 * in the gallery reducer, so a tile press reports the source as that surface's
 * fact and the sheet decides nothing.
 */
export function AttachSheet({
  sheet,
  send,
}: {
  sheet: AttachSheetState | null;
  send: (fact: GalleryFact) => void;
}) {
  function close(): void {
    send({ type: "attach-sheet-closed" });
  }

  return (
    <Sheet open={sheet !== null} onClose={close}>
      {sheet ? (
        <SheetBody testID="attach-sheet">
          <SheetHeader
            title={`Add images to ${imageKindLabel(sheet.kind)}`}
            closeLabel="Close add images"
            onClose={close}
          />

          <View className="flex-row items-stretch gap-3">
            {SOURCES.map((entry) => (
              <Pressable
                key={entry.source}
                accessibilityRole="button"
                accessibilityLabel={entry.label}
                onPress={() => send({ type: "attach-source-pressed", source: entry.source })}
                className={TILE}
              >
                <Icon as={entry.icon} aria-hidden className="text-muted-foreground size-8" />
                <Text className="text-center">{entry.label}</Text>
              </Pressable>
            ))}
          </View>
        </SheetBody>
      ) : null}
    </Sheet>
  );
}
