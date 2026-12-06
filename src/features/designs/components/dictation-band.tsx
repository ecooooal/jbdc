import { X } from "lucide-react-native";
import { Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import Animated from "react-native-reanimated";
import { Icon } from "@/shared/components/ui/icon";
import { Text } from "@/shared/components/ui/text";
import { cn } from "@/shared/lib/utils";
import { EASE_OUT_CSS, STATE_MOTION_DURATION_MS } from "@/shared/lib/motion";
import type { DictationState } from "../lib/dictation-reducer";

/** bodySm's 20px leading is the line the four- and eight-line rules count. */
const BODY_LINE_HEIGHT = 20;
/** While listening the body holds four lines. */
const LISTENING_LINES = 4;
/** A settled paragraph grows to eight lines before it scrolls. */
const SETTLED_LINES = 8;

/** The band head's elapsed time: minutes and padded seconds, in the mono voice. */
function formatElapsed(ms: number): string {
  const seconds = Math.floor(ms / 1_000);

  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/**
 * The paper band 12px above the control: one index line with the phase, the
 * elapsed time in mono, and a ghost ✕, then the text. While listening the body
 * holds four lines and accumulates every earlier slice's final in ink and the
 * open draft in the muted voice, rewritten in place. A slice final turns its
 * text to ink in 150ms. On settle the whole post-speech text is ink, grows to
 * an eight-line cap, and scrolls from its first word.
 */
export function DictationBand({ state, onClear }: { state: DictationState; onClear: () => void }) {
  const { fontScale } = useWindowDimensions();
  const listening = state.phase === "listening";
  const settled = state.phase === "settled";
  const head = listening ? "Listening" : settled ? "Heard" : "Transcribing…";

  return (
    <View testID="dictation-band" className="bg-card w-full gap-2 rounded-xl p-3">
      <View className="flex-row items-center gap-2">
        <Text variant="labelSm" className="text-muted-foreground">
          {head}
        </Text>
        <Text variant="monoSm" className="text-muted-foreground">
          {formatElapsed(state.elapsedMs)}
        </Text>
        <View className="flex-1" />
        <Pressable
          testID="dictation-clear"
          accessibilityRole="button"
          accessibilityLabel={settled ? "Clear dictation" : "Cancel dictation"}
          hitSlop={14}
          onPress={onClear}
        >
          <Icon as={X} className="text-muted-foreground size-4" />
        </Pressable>
      </View>

      <View testID="dictation-body" pointerEvents={listening ? "none" : "auto"}>
        {settled ? (
          <ScrollView
            testID="dictation-scroll"
            contentOffset={{ x: 0, y: 0 }}
            style={{ maxHeight: BODY_LINE_HEIGHT * SETTLED_LINES * fontScale }}
          >
            <Text variant="bodySm">{state.transcript?.text}</Text>
          </ScrollView>
        ) : (
          <Text variant="bodySm" numberOfLines={LISTENING_LINES} testID="dictation-lines">
            {state.slices.map((slice, index) => (
              <Animated.Text
                key={slice.sliceIndex}
                className={cn(slice.final ? "text-foreground" : "text-muted-foreground")}
                style={{
                  transitionProperty: "color",
                  transitionDuration: `${STATE_MOTION_DURATION_MS}ms`,
                  transitionTimingFunction: EASE_OUT_CSS,
                }}
              >
                {slice.text}
                {index === state.slices.length - 1 ? "" : " "}
              </Animated.Text>
            ))}
          </Text>
        )}
      </View>
    </View>
  );
}
