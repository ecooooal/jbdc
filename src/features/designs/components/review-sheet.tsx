import { View } from "react-native";
import Animated from "react-native-reanimated";
import { ChoiceRow } from "@/shared/components/choice-row";
import { ListGroup } from "@/shared/components/list-group";
import { SectionHeading } from "@/shared/components/section-heading";
import { Sheet, SheetBody, SheetFooter } from "@/shared/components/sheet";
import { SheetHeader } from "@/shared/components/sheet-header";
import { Button } from "@/shared/components/ui/button";
import { Text } from "@/shared/components/ui/text";
import { QUIET_ARRIVAL } from "@/shared/lib/motion";
import { cn } from "@/shared/lib/utils";
import {
  reviewSheetCanApply,
  reviewSheetHasNothingToAdd,
  reviewSheetOffersApply,
  reviewSheetSections,
  reviewSheetStage,
  type ReviewSheetEvent,
  type ReviewSheetRow,
  type ReviewSheetState,
} from "../lib/review-sheet-reducer";

/** What a missing value reads, in the form's own words. */
const NOT_SET = "Not set";

/** One row's change, from → to, as the sheet shows it. */
function changeText(row: ReviewSheetRow): string {
  return `${row.from ?? NOT_SET} → ${row.to ?? ""}`;
}

/** One row's spoken form: the field name carrying its change, as a checkbox hears it. */
function rowLabel(row: ReviewSheetRow): string {
  return `${row.label}: ${row.from ?? NOT_SET} to ${row.to ?? ""}`;
}

/**
 * One proposed change inside its section's bounded list. A readable row is a
 * checkbox taking the Deep Wood fill when checked, its label and change
 * crossing to the fill's ink; an unreadable row is no control at all — it
 * reads "could not read" in the muted voice and waits for the form instead.
 */
function ReviewRow({
  row,
  first,
  last,
  send,
}: {
  row: ReviewSheetRow;
  first: boolean;
  last: boolean;
  send: (event: ReviewSheetEvent) => void;
}) {
  if (row.unreadable) {
    return (
      <View
        className={cn(
          "min-h-11 flex-row items-center gap-3 px-4 py-3",
          !first && "border-border border-t",
          first && "rounded-t-xl",
          last && "rounded-b-xl",
        )}
      >
        <View className="flex-1 gap-0.5">
          <Text variant="labelSm" className="text-muted-foreground">
            {row.label}
          </Text>
          <Text className="text-muted-foreground">could not read</Text>
        </View>
      </View>
    );
  }

  const ink = row.checked ? "text-selection-foreground" : undefined;

  return (
    <ChoiceRow
      label={rowLabel(row)}
      selected={row.checked}
      selection="multiple"
      mark="check"
      divided={!first}
      first={first}
      last={last}
      onPress={() => send({ type: "row-toggled", field: row.field })}
    >
      <View className="flex-1 gap-0.5">
        <Text
          variant="labelSm"
          className={cn(row.checked ? "text-selection-foreground" : "text-muted-foreground")}
        >
          {row.label}
        </Text>
        <Text className={ink}>{changeText(row)}</Text>
      </View>
    </ChoiceRow>
  );
}

/**
 * The review sheet: what one Dictation proposes, beside the final Transcript
 * it was read from. It renders the review-sheet reducer's state and
 * dispatches its facts — the stage line announces politely, each readable
 * row is a checkbox carrying the field name and its change, Identity has no
 * bulk toggle, and Apply sits disabled until the last row lands. Nothing
 * here is editable, and nothing writes: Apply declares the sheet's effect
 * for the Edit visit to perform. Rows arrive inside the Quiet Turn, and
 * Reduce Motion resolves the arrival on the spot.
 */
export function ReviewSheet({
  state,
  send,
}: {
  state: ReviewSheetState;
  send: (event: ReviewSheetEvent) => void;
}) {
  const open = state.phase !== "closed";
  const stage = reviewSheetStage(state);
  const nothingToAdd = reviewSheetHasNothingToAdd(state);
  const offersApply = reviewSheetOffersApply(state);
  const speechError = state.phase === "speech-error";

  function dismiss(): void {
    send({ type: "dismiss-pressed" });
  }

  return (
    <Sheet open={open} onClose={dismiss}>
      {open ? (
        <SheetBody
          testID="review-sheet"
          scroll
          header={
            <SheetHeader title="Review sheet" closeLabel="Close review sheet" onClose={dismiss} />
          }
          footer={
            <SheetFooter>
              <Button size="sm" variant="ghost" onPress={dismiss}>
                <Text>Dismiss</Text>
              </Button>
              {offersApply ? (
                <Button
                  size="sm"
                  accessibilityLabel="Apply"
                  disabled={!reviewSheetCanApply(state)}
                  onPress={() => send({ type: "apply-pressed" })}
                >
                  <Text>Apply</Text>
                </Button>
              ) : null}
            </SheetFooter>
          }
        >
          {speechError ? (
            <Text>{state.speechError}</Text>
          ) : (
            <>
              {stage ? (
                <Text
                  accessibilityLiveRegion="polite"
                  variant="labelSm"
                  className="text-muted-foreground"
                >
                  {stage}
                </Text>
              ) : null}

              {state.transcript ? (
                <View className="gap-1">
                  <Text variant="labelSm" className="text-muted-foreground">
                    Heard
                  </Text>
                  <Text variant="bodySm">{state.transcript}</Text>
                </View>
              ) : null}

              {state.manualFields.length > 0 ? (
                <Text variant="muted">Enter by hand: {state.manualFields.join(", ")}.</Text>
              ) : null}

              {nothingToAdd ? <Text>Nothing to add.</Text> : null}

              {reviewSheetSections(state).map(({ section, label, rows, toggleLabel }) => (
                <View key={section} className="gap-2">
                  <View className="flex-row items-center gap-2">
                    <View className="flex-1">
                      <SectionHeading label={label} count={rows.length} />
                    </View>
                    {toggleLabel ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        accessibilityLabel={`${toggleLabel} ${label}`}
                        onPress={() => send({ type: "section-toggled", section })}
                      >
                        <Text>{toggleLabel}</Text>
                      </Button>
                    ) : null}
                  </View>

                  <ListGroup>
                    {rows.map((row, index) => (
                      <Animated.View key={row.field} entering={QUIET_ARRIVAL}>
                        <ReviewRow
                          row={row}
                          first={index === 0}
                          last={index === rows.length - 1}
                          send={send}
                        />
                      </Animated.View>
                    ))}
                  </ListGroup>
                </View>
              ))}

              {/* A development aid until the extraction run reports on its own:
                  each proposed row as the sheet resolved it. The stored value is
                  left out because the sheet never shows an id. */}
              {__DEV__ ? (
                <View className="gap-1">
                  <Text variant="labelSm" className="text-muted-foreground">
                    Proposed rows
                  </Text>
                  <Text selectable variant="monoSm" className="text-muted-foreground">
                    {JSON.stringify(
                      state.rows.map(({ field, to, unreadable }) => ({ field, to, unreadable })),
                      null,
                      2,
                    )}
                  </Text>
                </View>
              ) : null}
            </>
          )}
        </SheetBody>
      ) : null}
    </Sheet>
  );
}
