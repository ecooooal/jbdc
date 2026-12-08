import { Check } from "lucide-react-native";
import { Keyboard } from "react-native";
import { Button } from "@/shared/components/ui/button";
import { Icon } from "@/shared/components/ui/icon";

/**
 * The check that ends one raw text field, set after its Input and aligned to the
 * field's right edge. It takes the one fill the system reserves for an action
 * that carries light ink — Deep Wood. Its press only lowers the keys; the
 * field's own blur writes what it holds, so the check adds no second Save and no
 * reducer state. 40px is under the touch floor, so the 4px hitSlop carries the
 * target to 48.
 */
export function FieldCheck() {
  return (
    <Button
      size="icon"
      hitSlop={4}
      accessibilityLabel="Done"
      accessibilityHint="Closes the field and keeps what you typed"
      className="rounded-md shadow-none"
      onPress={() => Keyboard.dismiss()}
    >
      <Icon as={Check} className="size-5" />
    </Button>
  );
}
