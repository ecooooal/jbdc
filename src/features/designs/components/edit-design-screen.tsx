import { BlurTargetView } from "expo-blur";
import { router, useFocusEffect } from "expo-router";
import { ChevronLeft, Trash2 } from "lucide-react-native";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, type ComponentRef } from "react";
import { AppState, Keyboard, Pressable, View, type TextInputInstance } from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  KeyboardAwareScrollView,
  KeyboardController,
  KeyboardEvents,
} from "react-native-keyboard-controller";
import type { DesignEditableField } from "@/features/designs";
import { DESIGN_NAME_POLICY } from "../lib/records";
import { taxonomyLabel } from "@/features/taxonomy";
import { useTaxonomy } from "@/features/taxonomy/react";
import type { ExtractionRun } from "@/features/pipeline";
import { useVoiceFeatureBenchmark, useVoiceFeatureExtractor } from "@/features/pipeline/react";
import { useSpeech } from "@/features/speech/react";
import { FieldError } from "@/shared/components/field-error";
import { Sheet, SheetBody, SheetFooter } from "@/shared/components/sheet";
import { SheetHeader } from "@/shared/components/sheet-header";
import { Button } from "@/shared/components/ui/button";
import { Icon } from "@/shared/components/ui/icon";
import { Input } from "@/shared/components/ui/input";
import { Tabs, TabsContent } from "@/shared/components/ui/tabs";
import { Text } from "@/shared/components/ui/text";
import { DICTATION_ENABLED } from "@/shared/lib/dictation-flag";
import { QUIET_ARRIVAL } from "@/shared/lib/motion";
import { cn } from "@/shared/lib/utils";
import type { DesignTextEditableField } from "../lib/fields";
import type { EditDesignRow } from "../lib/edit-design-reducer";
import { dictationHasText, dictationIsLive } from "../lib/dictation-reducer";
import { DESIGN_SECTIONS, isDesignSectionTab, type DesignSectionTab } from "../lib/sections";
import { taxonomySelection } from "../lib/taxonomy-selection";
import { useDesignDetail } from "../lib/use-design-detail";
import type { ReviewSheetChoices } from "../lib/review-sheet-reducer";
import { fieldsFromDrafts, useReviewSheet } from "../lib/use-review-sheet";
import { useDictation } from "../lib/use-dictation";
import { useEditVisit, type MoveToTrash } from "../lib/use-edit-visit";
import { DesignStatusBadge } from "./design-status-badge";
import { DiagnosticsStrip } from "./diagnostics-strip";
import { DictationControl, DICTATION_SCROLL_CLEARANCE } from "./dictation-control";
import { DictationSheet } from "./dictation-sheet";
import { EditLoading } from "./edit-loading";
import { FieldCheck } from "./field-check";
import { FieldRows } from "./field-rows";
import { MaterialUseSheets } from "./material-use-sheets";
import { MaterialUsesSection } from "./material-uses-section";
import { ReadError } from "./read-error";
import { ReviewSheet } from "./review-sheet";
import { RowPencil } from "./row-pencil";
import { EditSectionTabs } from "./section-tabs";
import { TaxonomyField } from "./taxonomy-field";
import { TaxonomyParts } from "./taxonomy-parts";

/**
 * Keyboard-aware scrolling clears the focused field, but an open text field's
 * Done check sits after its input: the 40px check, the 8px gap above it and the
 * block's 16px padding. This insures that row too, so the last field on screen
 * opens with its check above the keys.
 */
const FOCUSED_FIELD_OFFSET = 128;

/**
 * Edit for one Design. The hero holds the Design's identity, which the owner
 * edits least; the Specification and Creative direction tabs hold the long
 * sections. Image work never passes through here (ADR-0004): Detail owns the
 * gallery. Every row writes itself when it is left, so there is no Save
 * button, toast, or confirmation: the owner changes a field, leaves it, and
 * the row is already stored. A tab change writes the draft it unmounts but
 * records nothing; Status is shown, not editable. Detail and the Library
 * follow through their live reads. The loading frame holds the fields' shape
 * and the dock waits for the fields.
 *
 * The identity rows use one grammar: an outlined block or hairline group, the
 * value, and a trailing pencil, with the Kraft press wash on press. Status is
 * the exception — a pill on its own line, outside every group, with no
 * affordance. Category and Collection open in one sheet.
 */
export function EditDesignScreen({
  designId,
  moveToTrash,
}: {
  designId: string;
  /**
   * The trash module's write, injected by the route so `designs` never imports
   * `trash`. The visit performs it when the header's Move to trash is pressed.
   */
  moveToTrash: MoveToTrash;
}) {
  const insets = useSafeAreaInsets();
  const { design, error: readError, status: readStatus } = useDesignDetail(designId);
  const { categories, collections, error: taxonomyError, status: taxonomyStatus } = useTaxonomy();
  const [state, send] = useEditVisit(designId, moveToTrash);
  const speech = useSpeech();
  const benchmark = useVoiceFeatureBenchmark();
  const extractor = useVoiceFeatureExtractor();
  const [dictation, sendDictation] = useDictation(speech, benchmark, extractor, DICTATION_ENABLED);
  const nameInput = useRef<TextInputInstance | null>(null);
  const descriptionInput = useRef<TextInputInstance | null>(null);
  /** The form beneath the mic, so the control's backdrop can blur it. */
  const formBlurTarget = useRef<ComponentRef<typeof View> | null>(null);

  /**
   * The Voice Feature's disk is read whenever Edit gains the focus. The same
   * read on the way back makes a download started from the missing-model
   * caption visible before the first tap; readiness is one fact shared by the
   * two screens, not a copy either one keeps.
   */
  useFocusEffect(
    useCallback(() => {
      if (!DICTATION_ENABLED) return;

      let active = true;

      speech.delivery.read().then(
        (reading) => {
          if (!active) return;

          sendDictation({ type: "readiness-changed", ready: reading.status === "ready" });
        },
        () => {
          if (!active) return;

          sendDictation({ type: "readiness-changed", ready: false });
        },
      );

      return () => {
        active = false;
      };
    }, [sendDictation, speech]),
  );

  /**
   * The keyboard's visibility is one dictation fact: the mic hides while the
   * keys are up with no run live, and returns on dismiss; the sheet's own
   * detent is not touched by the keyboard. The controller's settled state is
   * read before paint so the first painted frame already carries it; its two
   * lead-edge events report later moves.
   */
  useLayoutEffect(() => {
    sendDictation({ type: "keyboard-changed", visible: KeyboardController.isVisible() });

    const show = KeyboardEvents.addListener("keyboardWillShow", () =>
      sendDictation({ type: "keyboard-changed", visible: true }),
    );
    const hide = KeyboardEvents.addListener("keyboardWillHide", () =>
      sendDictation({ type: "keyboard-changed", visible: false }),
    );

    return () => {
      show.remove();
      hide.remove();
    };
  }, [sendDictation]);

  /**
   * The mic only ever opens a run or an unavailable door; the sheet's footer
   * owns the Stop, so a press while a run is live can no longer end it.
   */
  function pressDictation(): void {
    Keyboard.dismiss();
    sendDictation({ type: "start-pressed" });
  }

  useEffect(() => {
    if (!design) return;

    send({ type: "design-loaded", design, materialUses: design.materialUses });
  }, [design, send]);

  /**
   * Leaving the foreground flushes a draft the owner never left, so a kill from
   * the app switcher keeps it, and settles the microphone's transcript for the
   * return. Closing the screen flushes and then records the whole visit as one
   * Event; a visit that changed nothing declares no work at all (ADR-0004).
   * The microphone is cancelled before the flush: the dictation fact is sent
   * first so nothing is left open behind the visit's last write.
   */
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (status) => {
      if (status === "active") return;

      // iOS `inactive` also fires for Control Centre and the app switcher, so
      // flush there too: a kill may never report `background`.
      if (DICTATION_ENABLED) sendDictation({ type: "backgrounded" });
      send({ type: "app-backgrounded" });
    });

    return () => {
      subscription.remove();
      if (DICTATION_ENABLED) sendDictation({ type: "visit-closed" });
      send({ type: "visit-closed" });
    };
  }, [send, sendDictation]);

  /**
   * The taxonomy row resolves its stored ids through the name read (the
   * Design's Detail read), not the picker list, so a value whose row was
   * removed still reads its name. The picker supplies the live rows; the one
   * selector decides what their absence means, and only a ready picker can
   * prove a row was removed. The read's status is only that readiness: it
   * disables the sheets and gates the selector, never the name map.
   */
  const pickerReady = taxonomyStatus === "ready";
  const taxonomyNames = new Map<string, string>();

  if (design?.categoryId && design.category) {
    taxonomyNames.set(design.categoryId, design.category);
  }

  if (design?.collectionId && design.collection) {
    taxonomyNames.set(design.collectionId, design.collection);
  }

  const taxonomy = taxonomySelection({
    ids: { categoryId: state.draft.categoryId, collectionId: state.draft.collectionId },
    names: taxonomyNames,
    categories,
    collections,
    pickerReady,
  });

  /**
   * What the settled Transcript proposes, resolved the form's way: the
   * pipeline's field list reads the live taxonomy names, so a spoken name
   * matches the Collection even when the taxonomy displays a year beside it,
   * and the review sheet's choices turn that name into the id it would store
   * beside the label the row shows — the Detail read's name where the live
   * list no longer carries the row.
   */
  const liveNames = useMemo(
    () => ({
      categories: categories.map((category) => category.name),
      collections: collections.map((collection) => collection.name),
    }),
    [categories, collections],
  );

  const designCategoryId = design?.categoryId ?? null;
  const designCategoryName = design?.category ?? null;
  const designCollectionId = design?.collectionId ?? null;
  const designCollectionName = design?.collection ?? null;
  const draft = state.draft;

  // One memo for both handoff inputs: rebuilt only when the taxonomy names,
  // the Design's stored Category and Collection names, or the drafts move —
  // not on every render the screen happens to make.
  const reviewInputs = useMemo(() => {
    const currentCategoryNames: Record<string, string> = Object.fromEntries(
      categories.map((category) => [category.id, category.name]),
    );
    const currentCollectionNames: Record<string, string> = Object.fromEntries(
      collections.map((collection) => [collection.id, taxonomyLabel(collection)]),
    );

    if (designCategoryId && designCategoryName) {
      currentCategoryNames[designCategoryId] = designCategoryName;
    }

    if (designCollectionId && designCollectionName) {
      currentCollectionNames[designCollectionId] = designCollectionName;
    }

    const choices: ReviewSheetChoices = {
      byName: {
        categoryId: Object.fromEntries(categories.map((category) => [category.name, category.id])),
        collectionId: Object.fromEntries(
          collections.map((collection) => [collection.name, collection.id]),
        ),
      },
      currentNames: {
        categoryId: currentCategoryNames,
        collectionId: currentCollectionNames,
      },
    };

    return { choices, current: fieldsFromDrafts(draft) };
  }, [
    categories,
    collections,
    designCategoryId,
    designCategoryName,
    designCollectionId,
    designCollectionName,
    draft,
  ]);

  const recordExtraction = useCallback(
    (run: ExtractionRun) => sendDictation({ type: "extraction-run", run }),
    [sendDictation],
  );

  const [review, sendReview] = useReviewSheet({
    enabled: DICTATION_ENABLED && extractor !== null,
    engine: speech.engine,
    extractor,
    dictation,
    taxonomy: liveNames,
    current: reviewInputs.current,
    choices: reviewInputs.choices,
    onApply: (patch) => send({ type: "review-applied", patch }),
    onDiscard: () => sendDictation({ type: "review-dismissed" }),
    onExtraction: recordExtraction,
  });

  function textRowLeft(field: DesignTextEditableField): void {
    send({ type: "text-row-left", field });
  }

  function changeText(field: DesignTextEditableField, value: string): void {
    send({ type: "text-changed", field, value });
  }

  function openRow(row: EditDesignRow): void {
    send({ type: "row-opened", row });
  }

  function closeRow(): void {
    send({ type: "row-closed" });
  }

  /**
   * A text row is already mounted while it reads, so focusing it before the
   * reducer swaps rows moves the caret while the keyboard stays up. Opening
   * the taxonomy sheet is allowed to dismiss the keyboard.
   */
  function openTextRow(row: "name" | "description"): void {
    const input = row === "name" ? nameInput : descriptionInput;

    input.current?.focus();
    openRow(row);
  }

  function openTaxonomy(): void {
    Keyboard.dismiss();
    openRow("taxonomy");
  }

  /** The header only asks: the question owns what the answer means. */
  function askToTrash(): void {
    Keyboard.dismiss();
    send({ type: "trash-pressed" });
  }

  function dismissTrash(): void {
    send({ type: "trash-dismissed" });
  }

  function confirmTrash(): void {
    send({ type: "trash-confirmed" });
  }

  /** The tab it is leaving is unmounted, so the reducer writes its draft first. */
  function changeTab(tab: DesignSectionTab): void {
    send({ type: "tab-changed", tab });
  }

  function chooseCategory(categoryId: string | null): void {
    send({ type: "choice-chosen", field: "categoryId", value: categoryId });
  }

  function chooseCollection(collectionId: string | null): void {
    send({ type: "choice-chosen", field: "collectionId", value: collectionId });
  }

  function fieldError(field: DesignEditableField) {
    if (state.error?.field !== field) return null;

    return <FieldError message={state.error.message} />;
  }

  const editingName = state.editing === "name";
  const editingDescription = state.editing === "description";
  const live = dictationIsLive(dictation);
  const sheetOpen =
    state.editing !== null || state.materialUsePanel !== null || state.confirmingTrash;
  const formShown = !readError && readStatus !== "loading" && design !== null && state.isSeeded;
  const dictationShown = DICTATION_ENABLED && formShown;
  // The mic is the pre-run surface: it disappears as soon as a run opens its
  // sheet, so a settle never brings it back; only the settled footer's Clear
  // does.
  const controlShown =
    dictationShown &&
    !sheetOpen &&
    !dictationHasText(dictation) &&
    !live &&
    !dictation.keyboardVisible;

  return (
    <View
      style={{
        flex: 1,
        paddingTop: insets.top,
        paddingLeft: insets.left,
        paddingRight: insets.right,
      }}
      className="bg-background"
    >
      <View
        testID="edit-header"
        pointerEvents={live ? "none" : "auto"}
        accessibilityElementsHidden={live}
        importantForAccessibility={live ? "no-hide-descendants" : "auto"}
        className="flex-row items-center gap-2 px-4 pt-2"
      >
        <Button
          size="icon"
          variant="ghost"
          accessibilityLabel="Back to design"
          hitSlop={4}
          onPress={() => router.back()}
        >
          <Icon as={ChevronLeft} />
        </Button>
        <Text variant="h4" className="flex-1 leading-tight">
          Edit design
        </Text>
        {state.isSeeded ? (
          <Button
            size="icon"
            variant="ghost"
            accessibilityLabel="Move to trash"
            accessibilityHint="Opens the move to trash question"
            className="h-12 w-12 sm:h-12 sm:w-12"
            hitSlop={4}
            onPress={askToTrash}
          >
            <Icon as={Trash2} />
          </Button>
        ) : null}
      </View>

      {DICTATION_ENABLED ? (
        <View
          testID="diagnostics-gate"
          pointerEvents={live ? "none" : "auto"}
          accessibilityElementsHidden={live}
          importantForAccessibility={live ? "no-hide-descendants" : "auto"}
        >
          <DiagnosticsStrip
            state={dictation}
            send={sendDictation}
            benchmarkAvailable={benchmark !== null}
          />
        </View>
      ) : null}

      {state.trashError ? (
        <View className="px-6 pt-2">
          <FieldError message={state.trashError} />
        </View>
      ) : null}

      {readError ? (
        <View className="px-6 pt-4">
          <ReadError message="This design could not be loaded." error={readError} />
        </View>
      ) : readStatus === "loading" ? (
        <EditLoading />
      ) : !design ? (
        <View className="flex-1 items-center justify-center gap-2 px-6 pb-16">
          <Text variant="h4">Design not found</Text>
          <Text variant="muted" className="text-center">
            It may have been removed.
          </Text>
        </View>
      ) : !state.isSeeded ? (
        <EditLoading />
      ) : (
        <>
          <BlurTargetView ref={formBlurTarget} style={{ flex: 1 }}>
            <KeyboardAwareScrollView
              testID="edit-form"
              style={{ flex: 1 }}
              scrollEnabled={!live}
              pointerEvents={live ? "none" : "auto"}
              accessibilityElementsHidden={live}
              importantForAccessibility={live ? "no-hide-descendants" : "auto"}
              bottomOffset={FOCUSED_FIELD_OFFSET}
              contentContainerStyle={{
                gap: 24,
                paddingHorizontal: 24,
                paddingTop: 8,
                paddingBottom: insets.bottom + (DICTATION_ENABLED ? DICTATION_SCROLL_CLEARANCE : 0),
              }}
              keyboardShouldPersistTaps="handled"
            >
              <View>
                <Text variant="muted" className="mb-2">
                  Design name
                </Text>

                <View
                  className={cn(
                    "border-border overflow-hidden rounded-md border",
                    editingName && "bg-background dark:bg-input/30",
                  )}
                >
                  <Input
                    key="name-input"
                    ref={nameInput}
                    value={state.draft.name}
                    onChangeText={(value) => changeText("name", value)}
                    onBlur={() => textRowLeft("name")}
                    onSubmitEditing={() => nameInput.current?.blur()}
                    returnKeyType="done"
                    maxLength={DESIGN_NAME_POLICY.cap}
                    className={cn(
                      editingName
                        ? "h-auto min-h-0 border-0 bg-transparent! px-4 py-4 text-2xl font-serif leading-tight shadow-none"
                        : "absolute inset-0 opacity-0",
                    )}
                    pointerEvents={editingName ? "auto" : "none"}
                    accessible={editingName}
                    accessibilityElementsHidden={!editingName}
                    importantForAccessibility={editingName ? "auto" : "no-hide-descendants"}
                    accessibilityLabel={editingName ? "Design name" : undefined}
                  />
                  {editingName ? (
                    <>
                      {fieldError("name") ? (
                        <View className="px-4 pb-3">{fieldError("name")}</View>
                      ) : null}
                      <View className="items-end px-4 pb-4">
                        <FieldCheck />
                      </View>
                    </>
                  ) : (
                    <Pressable
                      onPress={() => openTextRow("name")}
                      accessibilityRole="button"
                      accessibilityLabel="Design name"
                      accessibilityValue={{ text: state.draft.name }}
                      className="active:bg-accent flex-row items-start justify-between gap-3 p-4"
                    >
                      <Text variant="h3" className="flex-1">
                        {state.draft.name}
                      </Text>
                      <RowPencil />
                    </Pressable>
                  )}
                </View>

                <View testID="design-status" className="mt-2 self-start">
                  <DesignStatusBadge status={design.status} />
                </View>

                <Text variant="muted" className="mt-3 mb-2">
                  Category and collection
                </Text>

                <Pressable
                  onPress={openTaxonomy}
                  accessibilityRole="button"
                  accessibilityLabel="Category and collection"
                  accessibilityValue={{ text: taxonomy.sentence.text }}
                  className="border-border active:bg-accent flex-row items-center justify-between gap-3 rounded-md border p-4"
                >
                  <TaxonomyParts sentence={taxonomy.sentence} />
                  <RowPencil />
                </Pressable>

                <Text variant="muted" className="mt-4 mb-2">
                  Description
                </Text>

                <View
                  className={cn(
                    "border-border overflow-hidden rounded-md border",
                    editingDescription && "bg-background dark:bg-input/30",
                  )}
                >
                  <Input
                    key="description-input"
                    ref={descriptionInput}
                    value={state.draft.description}
                    onChangeText={(value) => changeText("description", value)}
                    onBlur={() => textRowLeft("description")}
                    multiline
                    textAlignVertical="top"
                    placeholder={editingDescription ? "What the design is" : undefined}
                    className={cn(
                      editingDescription
                        ? "h-28 border-0 bg-transparent! px-4 py-4 text-base leading-6 shadow-none"
                        : "absolute inset-0 opacity-0",
                    )}
                    pointerEvents={editingDescription ? "auto" : "none"}
                    accessible={editingDescription}
                    accessibilityElementsHidden={!editingDescription}
                    importantForAccessibility={editingDescription ? "auto" : "no-hide-descendants"}
                    accessibilityLabel={editingDescription ? "Description" : undefined}
                  />
                  {editingDescription ? (
                    <>
                      {fieldError("description") ? (
                        <View className="px-4 pb-3">{fieldError("description")}</View>
                      ) : null}
                      <View className="items-end px-4 pb-4">
                        <FieldCheck />
                      </View>
                    </>
                  ) : (
                    <Pressable
                      onPress={() => openTextRow("description")}
                      accessibilityRole="button"
                      accessibilityLabel="Description"
                      accessibilityValue={{ text: state.draft.description || "No description" }}
                      className="active:bg-accent flex-row items-start justify-between gap-3 p-4"
                    >
                      {state.draft.description ? (
                        <Text className="flex-1 text-base leading-6">
                          {state.draft.description}
                        </Text>
                      ) : (
                        <Text variant="muted" className="flex-1">
                          No description
                        </Text>
                      )}
                      <RowPencil />
                    </Pressable>
                  )}
                </View>
              </View>

              {taxonomyError ? (
                <ReadError
                  message="The Category and Collection lists could not be loaded."
                  error={taxonomyError}
                />
              ) : null}

              <Tabs
                value={state.tab}
                className="gap-4"
                onValueChange={(value) => {
                  if (isDesignSectionTab(value)) changeTab(value);
                }}
              >
                <EditSectionTabs />
                {DESIGN_SECTIONS.map(({ tab, fields }) => (
                  <TabsContent key={tab} value={tab}>
                    <Animated.View entering={QUIET_ARRIVAL} className="gap-4">
                      <FieldRows
                        fields={fields}
                        draft={state.draft}
                        editing={state.editing}
                        error={state.error}
                        onOpen={openRow}
                        onChange={changeText}
                        onCommit={textRowLeft}
                      />
                      {tab === "specification" ? (
                        <MaterialUsesSection
                          uses={design.materialUses}
                          panel={state.materialUsePanel}
                          send={send}
                        />
                      ) : null}
                    </Animated.View>
                  </TabsContent>
                ))}
              </Tabs>
            </KeyboardAwareScrollView>
          </BlurTargetView>

          <Sheet open={state.editing === "taxonomy"} onClose={closeRow}>
            {state.editing === "taxonomy" ? (
              <SheetBody testID="taxonomy-sheet">
                <SheetHeader
                  title="Category and collection"
                  closeLabel="Close category and collection"
                  onClose={closeRow}
                />

                {taxonomyError ? (
                  <ReadError
                    message="The Category and Collection lists could not be loaded."
                    error={taxonomyError}
                  />
                ) : null}

                <TaxonomyField
                  label="Category"
                  mark="category"
                  placeholder="No category"
                  value={taxonomy.category.value}
                  items={taxonomy.category.items}
                  disabled={!pickerReady}
                  error={fieldError("categoryId")}
                  onSelect={(chosen) => chooseCategory(chosen?.id ?? null)}
                />
                <TaxonomyField
                  label="Collection"
                  mark="collection"
                  placeholder="No collection"
                  value={taxonomy.collection.value}
                  items={taxonomy.collection.items}
                  disabled={!pickerReady}
                  error={fieldError("collectionId")}
                  onSelect={(chosen) => chooseCollection(chosen?.id ?? null)}
                />
              </SheetBody>
            ) : null}
          </Sheet>

          <MaterialUseSheets panel={state.materialUsePanel} send={send} />

          <Sheet open={state.confirmingTrash} onClose={dismissTrash}>
            {state.confirmingTrash ? (
              <SheetBody testID="trash-sheet" scroll>
                <SheetHeader
                  title="Move to trash?"
                  closeLabel="Close move to trash"
                  onClose={dismissTrash}
                />
                <Text>This design leaves the Library. Its History and images are kept.</Text>
                <SheetFooter>
                  <Button size="sm" variant="ghost" onPress={dismissTrash}>
                    <Text>Keep</Text>
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    accessibilityLabel="Move this design to trash"
                    onPress={confirmTrash}
                  >
                    <Text>Move to trash</Text>
                  </Button>
                </SheetFooter>
              </SheetBody>
            ) : null}
          </Sheet>
        </>
      )}

      {dictationShown ? <DictationSheet state={dictation} send={sendDictation} /> : null}

      {dictationShown ? <ReviewSheet state={review} send={sendReview} /> : null}

      {dictationShown ? (
        <View
          testID="dictation-anchor"
          pointerEvents="box-none"
          className="absolute inset-x-0 bottom-0 z-30 items-center"
        >
          {controlShown ? (
            <DictationControl
              state={dictation}
              onPress={pressDictation}
              blurTarget={formBlurTarget}
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
