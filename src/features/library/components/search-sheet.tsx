import { Sheet, SheetBody, SheetFooter } from "@/shared/components/sheet";
import { SheetHeader } from "@/shared/components/sheet-header";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Text } from "@/shared/components/ui/text";
import type { LibraryScreenEvent } from "../lib/library-screen-reducer";

/**
 * The Library's search sheet: one focused field holding the submitted query.
 * Return, or the footer's Search, submits the trimmed text and closes the
 * sheet; an empty submit clears the query. A dismiss leaves the submitted query
 * unchanged and drops the draft, which the reducer owns.
 */
export function SearchSheet({
  open,
  draft,
  send,
}: {
  open: boolean;
  draft: string;
  send: (event: LibraryScreenEvent) => void;
}) {
  function dismiss(): void {
    send({ type: "sheet-dismissed" });
  }

  return (
    <Sheet open={open} onClose={dismiss}>
      {open ? (
        <SheetBody testID="search-sheet">
          <SheetHeader title="Search" closeLabel="Close search" onClose={dismiss} />
          <Input
            autoFocus
            accessibilityLabel="Search designs"
            placeholder="Search designs"
            value={draft}
            onChangeText={(text) => send({ type: "query-changed", text })}
            onSubmitEditing={() => send({ type: "query-submitted" })}
            returnKeyType="search"
            autoCapitalize="none"
            autoCorrect={false}
          />
          <SheetFooter>
            <Button onPress={() => send({ type: "query-submitted" })}>
              <Text>Search</Text>
            </Button>
          </SheetFooter>
        </SheetBody>
      ) : null}
    </Sheet>
  );
}
