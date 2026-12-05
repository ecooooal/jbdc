import { Keyboard } from "react-native";
import { useDatabase } from "@/features/database/react";
import { FieldError } from "@/shared/components/field-error";
import { SheetBody, SheetFooter } from "@/shared/components/sheet";
import { SheetHeader } from "@/shared/components/sheet-header";
import { Button } from "@/shared/components/ui/button";
import { Text } from "@/shared/components/ui/text";
import { collectionYearFromInput, createCategory, createCollection } from "../lib/records";
import { EntryFields } from "./entry-fields";

/** What the new-entry form reports: it creates, or names its refusal, or closes. */
export type NewEntryFact =
  { type: "created"; id: string } | { type: "refused"; message: string } | { type: "closed" };

/**
 * The one new-entry sheet: one name field, focused when the sheet opens, plus
 * the Collection's optional year. It stacks above whichever surface opened it —
 * the New design form's taxonomy sheet or the taxonomy list's section — and a
 * refusal stays here with the name the Owner typed. Return submits, and Cancel
 * or the header's Close reports a close so the surface can drop the draft.
 *
 * The form owns the write because only the taxonomy package knows how to create
 * an entry; the surface keeps the draft, the refusal, and what a completed
 * create selects. That is what lets the list and the New design form share the
 * same sheet without either owning the other's decisions. Its edit sibling
 * shares the field block but not the write: the route composes that one.
 */
export function NewEntryForm({
  kind,
  name,
  error,
  year,
  onNameChange,
  onYearChange,
  onFact,
}: {
  kind: "category" | "collection";
  name: string;
  error: string | null;
  /** The Collection's year while its sheet is open; the Category has none. */
  year: string;
  onNameChange: (name: string) => void;
  onYearChange: (year: string) => void;
  onFact: (fact: NewEntryFact) => void;
}) {
  const database = useDatabase();
  const title = kind === "category" ? "New category" : "New collection";

  function create(): void {
    // The sheet is about to leave on success; a refusal keeps it and the name,
    // with the message where the keys were.
    Keyboard.dismiss();

    if (kind === "category") {
      const result = createCategory(database, { name });

      if (result.kind === "refused") {
        onFact({ type: "refused", message: result.message });
        return;
      }

      onFact({ type: "created", id: result.category.id });
      return;
    }

    const result = createCollection(database, {
      name,
      year: collectionYearFromInput(year),
    });

    if (result.kind === "refused") {
      onFact({ type: "refused", message: result.message });
      return;
    }

    onFact({ type: "created", id: result.collection.id });
  }

  function close(): void {
    Keyboard.dismiss();
    onFact({ type: "closed" });
  }

  return (
    <SheetBody testID={`new-${kind}-sheet`} scroll>
      <SheetHeader title={title} closeLabel={`Close new ${kind}`} onClose={close} />

      <EntryFields
        kind={kind}
        surface="new"
        name={name}
        year={year}
        onNameChange={onNameChange}
        onYearChange={onYearChange}
        onSubmit={create}
      />

      {error ? <FieldError message={error} /> : null}

      <SheetFooter>
        <Button size="sm" variant="ghost" onPress={close}>
          <Text>Cancel</Text>
        </Button>
        <Button size="sm" onPress={create}>
          <Text>Add to list</Text>
        </Button>
      </SheetFooter>
    </SheetBody>
  );
}
