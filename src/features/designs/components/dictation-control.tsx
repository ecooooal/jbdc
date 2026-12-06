import { Mic } from "lucide-react-native";
import { Pressable, View } from "react-native";
import { Icon } from "@/shared/components/ui/icon";
import { Text } from "@/shared/components/ui/text";
import { cn } from "@/shared/lib/utils";
import { dictationCaption, type DictationState } from "../lib/dictation-reducer";

/** The caption hangs under the circle without widening the 56px target. */
const CAPTION_WIDTH = 112;
const CIRCLE_SIZE = 56;

/**
 * The Design Edit screen's floating microphone: the Library FAB's 56px twin.
 * Deep Wood at rest, Sage while the microphone is open, and half-strength
 * while the feature is unavailable or the finals settle. It is the stop control
 * while listening, so the way to stop never disappears. The caption is the
 * same state in the calm voice; no caption takes an error colour.
 */
export function DictationControl({
  state,
  onPress,
}: {
  state: DictationState;
  onPress: () => void;
}) {
  const listening = state.phase === "listening";
  const unavailable = state.phase === "unavailable";
  const settling = state.phase === "finalizing";
  const caption = dictationCaption(state);

  return (
    <View className="h-14 w-14 self-end">
      <Pressable
        testID="dictation-control"
        accessibilityRole="button"
        accessibilityLabel={caption}
        hitSlop={4}
        onPress={onPress}
        className={cn(
          "h-14 w-14 items-center justify-center rounded-full",
          listening ? "bg-secondary" : unavailable || settling ? "bg-selection/50" : "bg-selection",
        )}
      >
        <Icon
          as={Mic}
          className={cn(
            "size-6",
            listening ? "text-secondary-foreground" : "text-selection-foreground",
          )}
        />
      </Pressable>
      <Text
        variant="labelSm"
        className="text-muted-foreground text-center"
        style={{
          position: "absolute",
          top: CIRCLE_SIZE + 4,
          left: -CAPTION_WIDTH / 2 + CIRCLE_SIZE / 2,
          width: CAPTION_WIDTH,
        }}
      >
        {caption}
      </Text>
    </View>
  );
}
