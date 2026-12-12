# Code vocabulary

The words issues use come in three kinds: domain words (GLOSSARY.md owns them), code vocabulary (this file owns them — the codebase's own words for its mechanisms and parts), and plain English. Entries are added lazily, when an issue first uses the word.

## The test layers

**rule**:
A decision a surface makes, owned by its reducer and tested without a renderer. The test drives the reducer with a sequence of facts and asserts the next state and the declared effects. Its operational test is the stub: replace the transition with the state it was given and no effects, and the rule test must go red. The stub criterion covers claims about changed state or declared work. A claim of absence or of no declared effect is judged on the declared effects: the transition stub cannot redden it, because the stubbed state is the state it was given, so it is tested on effects rather than on the stub. A claim whose failure survives its operational test is not the reducer's, whatever the assertion text says.

**wiring**:
What only React can carry: a gesture dispatching the fact it names, a subscription hearing a fact and cleaning up, the state a component renders as the user sees it, and an effect reaching the handler it names. The test renders the surface through RNTL and asserts what is visible or what reaches the outside world. Its operational test is the stub: remove the dispatch, the subscription, or the performer, and the rendered test must go red. A rendered test that stays green with its wiring stubbed is a rule test in the wrong layer and belongs to the reducer.

## The database port

**DatabaseConnection**:
The open handle an adapter returns, which is a `Database` that can close. The provider holds the one it opened — the close beside the narrow port — and hands every screen the `Database`, so no screen can close the catalog. A transaction body receives a `Database` too, a nested transaction is a savepoint, and a body that throws rolls its own transaction back whole.

## The name rule

**the name rule**:
`src/shared/lib/name-rule.ts`: the one judge of the text the Owner types to name a record. `parseName` trims the text before it judges it, refuses a blank or over-long result with the record's own sentence, and answers only the trimmed text, so a caller cannot store what the rule has not judged. Each record owns a `NamePolicy` — its cap, the noun its sentences name, and any sentence that departs from the shared frame — so the rule knows no record; the shared frames read `A <noun> needs a name.` and `A <noun> name can be at most <cap> characters.`, and a policy may replace either sentence. The five typed texts the rule serves — Category, Collection, Material, Design, and Image note — each supply their own `NamePolicy` when they adopt the rule. The parse answers the refusal sentence alone: each write still builds its own field name and result type.

## The write pattern

The designs package's Edit visit proved this shape; the images gallery adopts it.

**fold**:
A pure function that maps one write attempt's observed ending into the feature's events. The designs precedent is `writeOutcome`; nothing else decides what an answer means.
_Note_: the glossary's _Avoid_ on "outcome" is scoped to the Decision Event; the fold's name is fine.

**attempt**:
One write try as data: the declared write beside its observed ending.

**ending**:
How an attempt concluded. A validating write answers one: `stored` with the row or rows it wrote, `refused` with the field and the owning module's sentence when a name, colour, or Collection year breaks its rule, or `<noun>-missing` for the row it targeted and did not find. An attach ends in the picker's answer beside `writeImages`' answer for an attach; a removal and a reclassification end in their own write's answer; an Image note write ends in `writeImageNotes`' answer for its kind. A write decides its refusal once and never throws for an answer — a database, callback, or programming failure still throws, so a bug is never shown as a refusal. The fold adds only the picker's answer to an attach and is total.

**effects**:
What a reducer's result asks a runner to perform, carried beside the state it returns. The reducer declares; the runner performs.

**runner**:
The one hook, `useReducerRunner` at `src/shared/hooks/use-reducer-runner.ts`, behind the visit, the gallery and the image detail. It owns the state, the latest state ref, the performer ref, the state-then-latest ordering, and the effect loop; each surface keeps only its perform body, which performs the effect and folds the ending. The performer ref takes the latest perform body in a layout effect on every commit, so `dispatch` depends on the reducer alone and is stable for the surface's lifetime, and a perform body is a plain function the surface need not memoise. It carries no policy: reviewing a write's behaviour means reading the surface's perform body and the fold.

## The Design change

**the design change**:
`src/features/designs/lib/design-change.ts`: the one comparison that answers what an edit changed. `designChange` returns each changed field as `{ from, to }` and the Material uses the edit added, removed, and corrected as whole uses, or null when nothing differs. A use is keyed by id and compared on Material, colour, and role, so its order in the read, its resolved name, and its timestamps are not a change. The flush asks which drafts it still owes, the write asks whether it needs a statement, and History asks for the diff it stores; no reader keeps its own rule.
_Note_: the domain glossary owns "Diff", the stored record of what an Event changed; the design change is the comparison behind it, not the stored shape.

**the design patch**:
The fields one write is asked to change: an absent field is left alone, and an explicit null clears an optional one. The flush builds it from the drafts through `fieldsAfterPatch`, the same normalization the write applies, and keeps only the fields that differ; `writeDesign` applies it in the same transaction as the Material use changes. Status and Images are never in it.

**the flush**:
The visit's one write of the drafts it still owes. Leaving a text row, changing a tab, backgrounding the app, opening another editor, confirming the trash question, and closing the screen all flush; `writesDrafts` narrows a row swap to the text row it left, and only a close arms the number of writes it declared and records the visit's one Event when they settle. It asks the design change which fields differ instead of predicting the store's normalization, so a stronger normalization cannot silently drop a draft.

## The Design search

**the design search**:
`src/features/designs/lib/search-text.ts`: the one module that owns what a Design is findable by. `designSearchText` resolves the Design's Category and Collection names and each Material use's name and colour from the database, then builds the stored `search_text` from its name, description, Specification and Creative direction values — blanks filtered, one space between parts, lowercased. The Collection year is deliberately out: a year names the season, not the Design, so matching it would return every Design filed in that year rather than the one the Owner asked for. `createDesign`, `writeDesign`, and the taxonomy rename's rebuild store its answer. `designSearchCondition` owns the read half beside it: it trims and lowercases the typed phrase, escapes `\`, `%`, and `_` so each matches itself rather than acting as a wildcard, and answers the `LIKE … ESCAPE` condition; text that is empty after trimming answers no condition, so an empty search box keeps the whole Library. The Library imports it from the Designs entry as the one text rule its query applies.

## The Event append

**the append**:
`src/features/database/events.ts`: the one insert into `design_events`, kept beside the table it writes. `appendDesignEvent` takes the caller's port and one Event's data — the id the caller made with the port's `newId()`, the Design's id, the kind, the why, the diff, and the time — and owns the row's columns, the null defaults, and the diff's JSON encoding (`object | null`, stored as JSON text or SQL NULL). It reads no vocabulary inside the diff and makes no id, so each writer keeps its own emptiness rule, its own projection into the stored diff, its own return value, and its own transaction; a new kind or column is one edit.

## The Trash

**forget**:
`forgetDesign`, the one disposal call each package that holds part of a Design exports: Designs forgets the Design's Material uses and its row, History its Events, and Images its Image rows — their notes go with them — answering each stored file once. A forget assumes it runs inside the caller's transaction and never refuses: the purge has already checked that the Design is in Trash, so a forget deletes what its package holds for that id and nothing else. The call order is History, Images, then Designs, because the foreign keys to `designs` are enforced and the row goes last. The purge names its three owners explicitly: a package that later gains a Design-owned table exports `forgetDesign` and is named beside them, so Trash is edited only to add that call, never to learn the table; a package that gains one and is not disposed still fails the purge loudly on its foreign key instead of orphaning rows. No registry and no dynamic discovery. Images' `releaseImageFiles` is the post-commit half: the purge hands it the files a forget answered, and a missing store writes nothing.

**the trash write**:
`src/features/trash`: `trashDesign`, the one write that moves a Design to Trash. It sets the row's deleted time and nothing else — no Event, no moved `updatedAt`, no Image or Material use touched — so the Design keeps its History and everything recorded on it. It answers the row it stored, or null when the Design is unknown or already in Trash. The Edit route injects the write into the visit, so `designs` never imports `trash`: on a confirmed move the visit flushes its drafts, waits for that write to report stored, then writes the trash, and a refused flush or a missing row writes no trash. The action is Edit's header action: one ghost trash glyph at the top right, 48×48, with the hint `Opens the move to trash question`. That question is one sheet on the shared wrapper: `Move to trash?`, the sentence `This design leaves the Library. Its History and images are kept.`, then Keep and the destructive `Move to trash` (labelled `Move this design to trash` for a screen reader). Keep, a dismiss, or a drag writes nothing; the confirm flushes and writes, and a stored removal dismisses to the Library.

## The Trash screen

**the Trash screen**:
`src/features/trash/react`: the destination behind the Library's gear menu that lists removed Designs, newest removal first, each row carrying the Design's name, its Category and Collection as one mono line, and `Trashed Nov 23` in mono-small. Its two writes are Restore and the purge question's purge. Restore clears the Design's deleted time and moves its updated time, so the Design returns to the top of the Library; it writes no Event, and the live read removes the row. The screen has no Cover, density, grouping, search, count, FAB, or bulk action, and no toast announces a restore.

**the trash row**:
One removed Design on the Trash screen: its name in the title voice, the names of the Category and Collection it kept joined by a middle dot in the mono voice, and the day it was trashed in mono-small. It is a plain hairline-separated row, not a card; its trailing controls are `Restore` and a trash control labelled `Delete permanently`.

**the purge question**:
The one sheet a trash row's trash control opens on the shared wrapper: `Delete permanently?`, then `This deletes the design, its History, and its images. This cannot be undone.`, with Keep and the destructive `Delete permanently` (labelled `Delete this design permanently` for a screen reader). Keep, a dismiss, or a drag writes nothing; the confirm asks each owner to forget its part in one transaction — History, then Images, then Designs — and then releases each of its image files no remaining Image row shares. It writes no Event, has no bulk action, and the confirmation's copy is the only warning.

## The shared controls

**the two-step delete**:
The one destructive rule for a note or a Material use: the first press arms the target by replacing its trash with the confirm word ("Delete" or "Remove"), and the second press on that word removes it. One delete is armed at a time; closing its surface, arming another, or — in the Material sheet — any other edit disarms it. No timer, no dialog, no undo. The arming is the state of the reducer that owns the surface showing the row — the gallery's for the notes sheet, the image detail's for its notes — and the control only renders it.

**the delete control**:
`src/shared/components/delete-button.tsx`: the trash the rule wears — a 16px glyph in a 40×40 ghost icon button, Faded Thread at rest. Once armed, the same button becomes the confirm word in the destructive variant, so the filled red and its foreground carry the second press on paper and on the photograph alike. The control's accessible hint promises the two presses while unarmed and names the confirming press once armed. Its first press cross-fades the trash into the word in 160ms and settles the button's width around it; a press dips to 0.98 in 120ms, the one motion this control adds to the shared tonal wash, and reduced motion resolves the swap on the spot. The notes list and the Material sheet use it.

**the press beat**:
`usePressFeedback` at `src/shared/hooks/use-press-feedback.ts`: the mechanism a press answers through — a 0.98 dip under a tonal wash over 120ms, both transition styles the consumer renders on a Reanimated `Animated.View`, the one component that runs them; reduced motion keeps the wash and drops the dip. A plain React Native component runs no CSS transition, so a dip declared as a uniwind class (`active:scale-[0.98]`) lands as a one-frame snap that every suite passes — the spelling `scripts/check-press-beat.mjs` fails on. The choice row, the filter sheet, the dictation control, and the role picker's rows wear it; a full-width row takes the wash alone and never dips, and the delete control animates its own press.

## The shared surfaces

**the list box**:
`ListGroup` at `src/shared/components/list-group.tsx`: the one bounded list on paper — a Thread Line border, square outside and rounded inside, so a row's wash and its chosen fill never paint past the plate. Its rows divide themselves with a top hairline; the box owns no padding and no rule of its own. The choice, status, and filter sheets, Edit's field rows, the taxonomy lists, and the Material table all draw their lists through it.

**the Thread Line**:
`Hairline` at `src/shared/components/list-group.tsx`: the world's hairline as its own element, horizontal by default and stretching to its row when vertical. It is used where a border would resize the box it divides — the section headings' rule, a group header's rule, the dividers between grouped icons.

**the choice row**:
`ChoiceRow` at `src/shared/components/choice-row.tsx`: one row of a bounded choice list. Chosen, it turns the Deep Wood fill up in 150ms under Unbleached Paper ink, with the medium weight; a multiple choice adds the trailing check and is a checkbox, a single choice is a button with a selected state, and a disclosure row announces its expanded state. The whole row dips to 0.98 in 120ms while the Kraft wash arrives, and its first and last rows carry the box's corners. A quiet row names an absence and reads in Faded Thread until chosen. The choice sheet, the status sheet, and the filter sheet's two lists render their rows through it.

**the section heading**:
`SectionHeading` at `src/shared/components/section-heading.tsx`: a section's name, a Thread Line rule to the edge, and an optional count in the mono voice. The Library's Collection headers and the filter's facets read it at the micro-label size in Faded Thread; Detail's Material block reads it at the label size in the page's ink.

**the confirm question**:
`ConfirmSheet` at `src/shared/components/confirm-sheet.tsx`: the one destructive question on the shared wrapper — a title, the sentence that says what confirming destroys, and Keep beside one destructive action. The surface owns the open state and the write; Keep, a dismiss, a drag, or Android's Back report the same cancel fact. Trash's purge and the taxonomy list's delete both ask this way.

**the empty page**:
`EmptyState` at `src/shared/components/empty-state.tsx`: one quiet title, the sentence that explains the absence, and the one action that fills it, centred in the room the surface gives it. An empty Library and an empty Trash read as the same kind of place.

**the empty line**:
`EmptyLine` at `src/shared/components/empty-state.tsx`: the muted sentence a list shows in place of its rows, with the list's gutter when it sits in a box and the Thread Line under it when another row follows. The Material table, the taxonomy lists, and the filter's empty facets read it; outside a box it is plain prose.

**the add row**:
`AddRow` at `src/shared/components/empty-state.tsx`: the last row of an editable list — a muted plus and the words that add one, taking the rows' gutter and press wash. The Material table and the taxonomy lists end on it.

## The sheets

**the sheet wrapper**:
`Sheet` at `src/shared/components/sheet.tsx`: the one place the app configures a modal bottom sheet — a closed detent, a floating content detent, the paper surface, and the close fact. Every sheet wears the same plate: an inset dashed frame in Faded Thread, on a tone that steps once per sheet stacked above it (`sheet`, `sheet-stacked`, `sheet-stacked-deep`). `SheetSurface` fills the card, `SheetBody` draws the inset frame and supplies its one gutter, and `useSheetDepth` tracks the stack. A body whose rows can outgrow the card asks `SheetBody` to scroll them (`scroll`): the plate and the gutter stay anchored to the card while the rows move inside them, so a form's first field and its footer stay reachable at the largest text scale; a body that does not ask hugs its rows. `SheetHeader` is the header every sheet opens with: its title in the serif voice, taking the row's free width and wrapping rather than clipping, and one ghost X labelled for its sheet. The card settles inside the Quiet Turn budget. It carries no rules and no state; the surface that owns the open state says what a close means. A drag to the closed detent, the scrim, a screen reader's dismiss, or Android's Back all report through it. A surface may ask for the peek detent (below); one that does not keeps its two detents and its drag-to-close.

**the peek detent**:
The opt-in low detent between closed and content: a strip of the card's own header that keeps the sheet on screen while its content rests. `Sheet` exposes it only to a surface that asks for it; the dictation sheet is its first consumer, where the chevron-down or a drag down rests the run at the strip and only the surface's own reset action — never a gesture — closes the card. Mid-drag position belongs to the host and never crosses into reducer state; the detent the surface rests at is the reducer's, reported as a fact when the gesture ends.

**the read row**:
`components/field-rows.tsx`, and the shape the identity rows share: the value, and one trailing 16px pencil in Faded Thread. The name, Category and collection, and Description blocks take it inside their outlines; a Specification or Creative direction row takes it after its value. The pencil is decorative, so the row keeps its own role and label, and the row takes the Kraft press wash for the 120ms press beat. Its Input is mounted underneath from the start — hidden, not absent — so a press moves focus into the next row before the previous one unmounts and the keyboard stays up. Status is the one field that is not a read row.

**the choice sheet**:
`components/choice-sheet.tsx`: the picker Edit's Category, Collection, and Material fields open. Its trigger is the select's shell — Warm Paper, a Thread Line stroke, the field's radius and height, a Faded Thread chevron — and the options open on the shared wrapper above the sheet that holds the field, one tone deeper, so a choice costs no popover. The list is one Thread Line box of rows, each at least 44pt tall with the Kraft press wash; the chosen row turns the solid Deep Wood fill up inside the state beat, under Unbleached Paper ink and the medium weight instead of a trailing check, because a check on paper was too quiet to read at a glance, and the row that clears the choice reads in Faded Thread until it is chosen. Opening dismisses the keyboard first, because a choice may sit beside a field that already holds the keys. The control keeps only whether it is open; a choice is reported as the field's fact, which the visit owns, so no component decides anything else. The create form picks Category and Collection through the same sheet, and its new-entry sheets stack above it.

**the status sheet**:
`components/status-sheet.tsx`: Detail's Status picker, opened from the kebab's `Change status` on the shared wrapper. It lists the five offered Statuses in lifecycle order — Concept, In Development, Approved, Produced, Rejected — as rows at least 44pt tall that dip over the Kraft press wash, the Design's current Status filled, checked, and in the medium weight. A non-rejected row closes the sheet and writes at once; the checked row closes with no write. Rejected keeps all five rows in place, takes the Kraft tint, and expands the shared decision fields beneath the list — Reason (optional) and Potential improvements (optional), both empty — above `Reject design`, which closes the sheet and writes one `decision` Event carrying the move and the why. The current check stays visible while the form is open, so a mis-tap can still choose another row, and pressing Rejected again keeps the typed draft. Any dismiss after expanding drops the form and writes nothing, and no toast or banner announces either write.

**the decision block**:
`components/decision-block.tsx`: the Design screen's latest Decision, directly under the identity block and above the gallery. It reads `Latest decision · <date>` in the mono voice from the newest `decision` Event, then `Rejected · <reason>` or `Rejected · no reason recorded`, then `Potential improvements: <text>` when the Event recorded any. It is the Event's record, not the Design's current Status, so a revived Design keeps the dated rejection. `Add a decision` sits in the block only while the Design is Rejected; a rejected Design with no decision Event shows the no-reason line and the action with no date.

**the decision sheet**:
`components/decision-sheet.tsx`: Detail's later-decision form on the shared wrapper, opened by the block's `Add a decision`. It is titled `Add a decision`, and its Reason (optional) and Potential improvements (optional) are the status sheet's shared fields, prefilled from the latest Decision — empty when there is none — and editable. `Save decision` is disabled while both trimmed fields are empty and enabled as soon as either holds text; saving closes the sheet and writes one `decision` Event with no Status diff, and the block updates through the live read. Any dismiss drops the drafts and writes nothing.

**the taxonomy sheet**:
Edit's Category and Collection sheet on the shared wrapper: the title "Category and collection", the two fields that each open a choice sheet, and a Close labelled "Close category and collection". A choice sends `choice-chosen` and writes at once while both sheets stay open; Close sends `row-closed`. Its open state is the visit's `editing: "taxonomy"`, so no component boolean sits beside it. Both values resolve through the name read, not the picker list, so a Design whose entry was removed still shows its name; that removed entry is the choice sheet's one removed row, kept as the chosen row and marked.

**the taxonomy sentence**:
`taxonomySelection` at `src/features/designs/lib/taxonomy-selection.ts`: the one pure call that turns the draft's Category and Collection ids, the names the Design read resolved, the picker's raw lists, and whether the picker has answered into both selections and the identity row's one line. A stored name always shows; a value counts as removed only when the picker is ready, its id is absent from the list, and the name read resolved a label. The sentence carries the pair of labelled parts the row inks and the text a screen reader reads, from one result, so the visible row and its accessibility value cannot disagree. Edit and the New design form both read it; the form's block gets a Collection's year from the same rule.

**the removed marker**:
`Dress (removed)` or `SS24 (2022) (removed)`: the suffix `taxonomySelection` adds to a Category or Collection whose row left the picker, read in the muted voice. The name comes from the name read so the row never pretends the Design has none, and the choice sheet offers the current removed entry as its chosen row — no other removed entry is offered. Clearing writes `null` and the marker goes with the value; choosing a live entry replaces the removed one. The New design form opens the same sheet but never sees a removed row, because it has no stored value to keep.

**the material sheets**:
`components/material-use-sheets.tsx`: Edit's three Material sheets, rendered beside the screen on the shared wrapper. Add material holds Material — which opens a choice sheet — over a ghost "New material" action, then Colour and Role — `material-use-role-picker.tsx` draws the three roles as one radio row each inside a Thread Line box; its footer's "Add to design" sends `material-use-add-confirmed`, while Cancel and Close discard the unconfirmed use. Edit material writes each field as it changes and is left by the header's X or the footer's Done, either of which flushes an unwritten colour through the panel's `closed` fact; the notes' two-step trash at the footer's leading edge sends `remove-pressed`: the first press arms it, the second writes the removal. New material stacks above Add material: one focused name field whose Return writes through `createMaterial`, selecting the new Material and closing on `stored`, or keeping the sheet open with the write's sentence on `refused`; Cancel or Close returns to Add material with its choices intact. Add and Edit share the visit's one `materialUsePanel`; New material keeps the inline slice's `open`. Each header is its title in the serif voice and one ghost X, labelled "Close add material", "Close material", or "Close new material".

## The taxonomy list

**the taxonomy list**:
`src/features/taxonomy`: the Categories and collections screen behind the Library's gear menu. Two sections, Categories then Collections, list the live rows by name — a Collection by name, then year with no year before any year, then id, and read through `taxonomyLabel` — each row carrying its label, `<n> designs` in the muted mono voice, and a trailing trash control. The row's body opens the one edit sheet prefilled with its name and, for a Collection, its year, and announces `Edit <label>`; the edit sheet is the new-entry form's sibling and shares its field block, while the trailing trash control keeps its own delete question. Each section ends in one ghost `New category` or `New collection` action, and the shared new-entry form lives in this package so the New design form opens the same one. Save always performs, even when nothing changed, and a year-only change renames the same Collection; a collision keeps the sheet with its draft and a message naming the entry's label. The screen takes the rename as a prop: the taxonomy entry composes it with the Designs package's search-text rebuild in one transaction, because Taxonomy cannot import Designs, and the route injects that rebuild. A rename writes no Event and moves no Design's updated time; History resolves names through the name read, so a past card reads the new name. The trash control opens the one delete question on the shared wrapper: `Delete category?` or `Delete collection?`, then `<n> designs use <label>. They keep showing it.`, with Keep and the destructive Delete category or Delete collection. Keep or any dismiss writes nothing; Delete sets the row's deleted time and nothing else, so the entry leaves every picker while every Design that already chose it keeps resolving the name. There is no reorder, merge, or restore row: a removed Collection returns when its name and year both return, while a name with a new year adds a new entry. The read is a live read over `categories`, `collections`, and `designs`, because a Design write moves a count.

## The Design screen's images

The Design screen's gallery, its parts, and its writes.

**the gallery**:
The images component on the Design Detail screen: the inline pager, its chrome, the stage block, and the image detail it opens.
_Note_: the Library entry's _Avoid_ on "gallery" bars calling that screen by this word.

**the image block**:
The Design screen's region that holds the gallery, between the identity and the recorded sections.

**the journey**:
One design's images grouped by kind, in process order — inspiration, sketch, prototype, final — oldest first within each.

**the stage**:
One kind's group in the journey: the images that share a kind.
_Note_: the Status entry's _Avoid_ on "stage" is about a design's standing, not this grouping.

**the pager**:
The gallery's swipe surface: one image at a time on a full-bleed 3:4 stage, the image fitted whole on photography black, walking the journey in order and stopping at either end.

**the notes button**:
The gallery's bottom-right control, carrying the current image's note count; one press opens the notes sheet.

**the notes sheet**:
The current image's notes in one sheet: the count and Close at the top, Add note expanding the inline composer, and every note below, oldest first, with the two-step delete. Only the list scrolls; the header and composer stay above it.

**the composer**:
The notes sheet's inline composer: the draft textarea with Save and Cancel, bound to the image it was opened on. Save is disabled while the trimmed draft is empty; a stored note collapses it and leaves the sheet open, while Cancel or closing the sheet collapses it and drops the draft; changing the image drops it.

**the image detail**:
The full-screen view a tap on the image opens: one image on the black photography surface, the four kind pills that reclassify it, Remove behind its one question, and the notes list read-only with the two-step delete. No add, no pager, and no sheet opens over it.

**the stage block**:
The four stage tabs and the open stage's single image row, with the plus card at the row's end.

**the plus card**:
The stage row's add-images card. A press opens the picker and attaches what comes back to the stage the row is showing.

**the picker**:
The system image-file chooser, as a port. It answers picked files, a backed-out cancel, or a denied permission — three endings, only one worth telling the owner about.

**the attach notice**:
The stage block's one line after an attach: `camera-denied` when the camera's permission was refused, `could-not-add` when the write did not take, or `already-added` with the number of picked files whose bytes were already on the Design. A cancel says nothing. One skipped file reads `That image is already on this design.`; several read `<n> of those images are already on this design.`; a new attach press or a stage press clears it. The whole notice reads in `text-muted-foreground`, never in the destructive red.

**the live read**:
The reactive database read that re-runs whenever the tables it watches change. A write lands through it; the gallery and the notes never copy rows.

**the write path**:
The images module's three writes, split by what each one needs. `writeImages` owns attach and remove — the only image write that takes an Image store, nullable because the provider may be absent, and the one that answers `store-failed` for that absence. `reclassifyImage` owns the kind change, takes no store, and answers no Event, because the image detail records the visit's one net `image_change` when it closes. `writeImageNotes` owns add-note and remove-note, takes no store, and records no Event. Each answers only the endings its own change can produce — an attach cannot answer with a note's refusal — and a failed copy, a missing store, and a store that cannot release a file never throw.

**the reclassification recorder**:
`recordImageReclassification` at `src/features/images/lib/records.ts`: the one append for the kind a closed image detail netted. It is handed the Image the visit opened on and the live Image it closed on; a same-kind close, or an Image the catalog no longer holds, appends nothing. A net change appends one `image_change` through History at the close's time, so History orders it where the owner left. `reclassifyImage` records no Event, and the image detail's runner performs the close effect with this recorder, so History stays out of the component.

**the duplicate rule**:
A file's identity is the SHA-256 of its bytes; the extension never distinguishes two files. The rule is per Design: an attach skips a picked file whose bytes a row already holds — in any stage — and stores the rest, so another Design may attach the same file and reclassifying the existing Image is the fix for a file in the wrong stage. Repeated bytes inside one pick store one Image under the first pick's kind. An all-duplicate attach writes no row, records no Event, and moves no updated time; a partial attach records one `image_change` Event naming only the Images it stored. The attach's `stored` answer carries the count as `skipped`, and there is no new ending. `copy` still keys a file on its content hash; a skipped pick's copy is released when no row references that key, while the duplicate's own file stays. An old Design's duplicate rows are left to the Owner.

**the missing-adapters guard**:
The two images perform bodies' answer when an adapter is missing. The gallery's perform body, with no image store or picker available, cannot attempt an attach and says nothing on the stage row; the image detail's performer hands its possibly-null store to `writeImages` for a removal, so a removal without one answers `store-failed`, while a kind change goes to `reclassifyImage`, which needs no store.

## The Library's filters

The domain glossary owns Library and Rejected; these are the code's names for how the screen narrows the catalog and how the active filter reads back.

**the search sheet**:
The sheet the Library's Search action opens on the shared wrapper, titled `Search`, with one focused field holding the submitted query. Return, or the footer's `Search`, trims the draft into the filter and closes the sheet; an empty submit clears the query. A dismiss leaves the submitted query unchanged and drops the draft.

**the filter sheet**:
The sheet the Library's Filter action opens on the shared wrapper, titled `Filter`, with three scrolling sections — Status, Collection, Material — each a hairline box of multi-select rows that apply live and take the chosen fill. Status offers all five; Collection and Material read the live lists. `Clear filters` resets the three facets and keeps the query, and `Done` closes.

**the filter pill**:
The chip under the Library's header that names one active facet or counts several: `Status · Rejected`, `Status · 3`, and the same for Collection and Material. It appears only when its facet differs from that facet's default, so the four active Statuses show no pill. One value is named; several are counted. Its X resets that facet — Status returns to the four active Statuses, and Collection and Material clear — and pressing its body opens the filter sheet. Pills are derived from the filter, never stored, and they wrap at large text.

**the query pill**:
The chip under the Library's header that carries the submitted search text. It appears only while the text is non-empty; pressing its body reopens the search sheet prefilled, and its X clears the query alone. Clearing the query keeps the facets.

## The Library's preferences

Device-local choices the settings store keeps. The domain glossary owns Library and Collection; these are the code's names for how the Library arranges itself.

**the Group control**:
The Library header's leading control: one outlined trigger carrying `Group` above its current value, `Design` or `Collection`, and opening the menu whose `Group by` radio chooses between them. It names only the arrangement — the Library has one view — and the control no longer names a view.

**grouping**:
The Library's ordering choice, chosen inside the Group control's `Group by` radio: *Design*, the flat, most recently updated first stream, or *Collection*, designs gathered under their Collection — the freshest Collection first, "No collection" last. Stored behind its own settings key, validated on read. Every filtered result keeps it.

**the settings menu**:
The display preferences the Library's header gear opens: Density and Dark mode, one switch row each. Each switch is drawn as a pair of glyphs in one outlined shell instead of a track and thumb: for Density, one rectangle for the single view and two columns for two designs per row; for Dark mode, a sun for light and a moon for dark. The side showing the current state takes the Kraft fill, and the whole pair is one 48dp-tall switch target. Density is on for the single view and off for two designs per row; Dark mode is on for the dark scheme and off for light. Both switches keep the menu open, so both can change in one visit; the dropdown primitive owns the open state, and a tap outside or Android's Back closes it. The menu is presentational — the density and theme hooks own the values it shows.

**single view**:
The Library at density 1: one Design per page, its Cover filling the frame beneath a details panel, paged horizontally in the grouping's order and bounded at the first and last Design. A Design with no Cover keeps the page's shape with the dashed placeholder, and the panel blurs only photography.

**theme**:
The Owner's app-wide appearance: a Dark mode switch in the settings menu, drawn as a sun and a moon and on for dark and off for light. The stored choice is *light*, *dark*, or *follow-system*; follow-system is the default until the first toggle, then the switch stores a fixed mode and follow-system is no longer reachable. Stored behind its own settings key and validated on read, so nothing stored means the system's appearance. The root applies it through the styling engine and the navigation theme, so every surface and the navigation chrome follow it.
_Note_: the palettes live in `src/global.css`; `src/shared/lib/theme.ts` derives the navigation theme from the same values. This word is the Owner's choice, not those.

## The Library's FAB

**the FAB**:
The Library's floating action button in the bottom corner: one 56px Deep Wood circle carrying a plus, opening the create screen in one press. It owns add now that the header carries no create button, and it is present on every filtered result. It keeps one corner at every density, and the single view's panel leaves that corner clear.

## The extraction

The driver-free half below the frozen Transcript seam. The pipeline assembles the field list; nothing here knows the Design form.

**FieldDef**:
`src/features/extraction/lib/contracts.ts`: one field the extraction passes are offered — the Design field's key, the form's own label, its kind (`line`, `paragraph`, or `choice`, where `paragraph` is the form's multiline flag), the live taxonomy names as options for a choice, its authority (`rule` or `llm`, never both), the rule that owns it, and the plain-language hint the prompt restates. It carries no Design-form knowledge; the pipeline builds it.

**Candidates**:
`Record<string, string>`: the values a pass proposes before anything is applied. A key present means the transcript mentioned that field; an omitted key means it did not, never a placeholder. The rules pass and the extractor are disjoint by field authority, so the merge is a plain union.

**ExtractError**:
`{ stage: "init" | "generate" | "parse" | "timeout"; message: string }`: how an extraction run fails. The stage names where it failed and the message is the one sentence a surface can show; a truncated generation is a hard error, never a partial candidate set.

**DeterministicPass**:
`runDeterministicPass` at `src/features/extraction/lib/deterministic-pass.ts`: the offline rules pass. It reads the transcript and the field list and proposes Candidates only for fields whose authority is `rule` and whose kind is `choice` with a non-empty `options` list, matching the live taxonomy names supplied through those options by whole name, ignoring casing and whitespace and preferring the longest live name when several match. A rule-owned field with no match is omitted, so it stays unchanged; the model never backfills it.

**ExtractionRun**:
`{ promptMs, decodeTokensPerSecond, rawAnswer, candidates, rejected, error }` at `src/features/extraction/lib/contracts.ts`: what one extraction answers — success or failure. It carries the completion's measured prefill time and decode rate, the model's raw answer verbatim, the candidate set that survived the extractor's drops, one `rejected` entry per dropped value with its reason (`abstained` for the instructed `none`, null, or blank; `not-owned` for a key the rules pass owns), and the `ExtractError` stage when the run failed, with an empty candidate set and no partial set. The pipeline keeps the record on its state and Edit's diagnostics strip reads it; memory only, no file and no database row.

**LlmExtractor**:
`createLlmExtractor` at `src/features/extraction/lib/llm-extractor.ts`, over the narrow `LlmRuntime` port the Expo adapter backs with a llama.rn context and a suite with a fake: given a transcript text and a field list, it builds the prose-schema prompt (every LLM-owned field restated in fixed key order, the transcript last, `none` the instructed abstention) and the real schema, asks for one deterministic completion (temperature 0, top-k 1, a fixed seed, thinking off), and answers one `ExtractionRun` — never a bare candidate set or a bare error. Only LLM-owned fields enter the schema, the prompt, and the emitted set, so its candidates and the rules pass's stay disjoint by construction. An abstained field (`none`, null, or blank) and a key the rules pass owns are each dropped after generation with the reason the record carries, a truncated generation is a hard `ExtractError` rather than a partial candidate set, and stored Transcript fixtures drive its contract tests over a mocked runtime. Its budget is `DEFAULT_LLM_BUDGET`'s, the one definition the benchmark probe also runs under: the target device's measured table (31.8 tokens per second prefill, 12.9 decode on the 6 GB Redmi Note 13 4G) affords an about-ten-second completion deadline, prefill included — six seconds for the prompt plus the transcript and four for the three short fields — and the generation cap is what that deadline leaves after prefill at the measured decode rate, held conservatively below it, so a slow run ends by the deadline and never at the cap's hard truncation. The five-second readable target governs when the review sheet reads, not when the last token lands. The deadline is the shipped constant; a benchmark run re-derives the generation cap against it from its measured prefill at its measured decode rate — a shortfall shrinks the token cap, and the field cut answers the same measurement with fewer fields — and a run that outruns the deadline answers a timeout `ExtractError`. The runtime's optional `load` happens before that deadline starts, so the first dictation after launch keeps its whole budget instead of spending it on the model's own load; a load failure is an init-stage `ExtractError`. The extractor's `warm` entry asks that same load port with no completion; the dictation reducer's open transition declares the warm once per open, so a Dictation's own duration pays for the model's load; a warm that fails answers nothing — the extraction asks again at stop and records its own init-stage `ExtractError` — so warming never blocks a recording. The shipped adapter (`createExpoLlmExtractor` at the package's Expo seam) loads one llama.rn context under the shipping settings in `load` and translates the core's request into the runtime's dialect — the real schema moves into `response_format` as its `schema` object, the only field the runtime reads to build its grammar, and the port's `json_schema` field, which the runtime never reads, is dropped — the schema-converter gate's chosen path, the same schema the benchmark ships, with the gate itself measured on device; a context that will not load answers an init-stage `ExtractError`.

**the LLM settings**:
`src/features/extraction/lib/llm-settings.ts`: the shipping load and completion parameters, pinned driver-free — a 2048-token context window, one parallel sequence, zero GPU layers, four threads, memory mapping, thinking off, deterministic decoding (temperature 0, top-k 1, a fixed seed), speculative decoding unset, and no hardcoded end-of-sequence token, which the runtime reads from the model file. The Expo adapter spreads them into llama.rn; nothing else sets them.

**the LLM benchmark**:
The measurement the pipeline's Voice Feature benchmark runs over the extraction package's `LlmBenchmark` port (`src/features/extraction/lib/benchmark.ts`): `buildExtractionSchema` builds the schema the extractor ships (LLM-owned fields only, every field optional, a choice constrained to its live options), the prompt restates those fields in prose with the transcript last, and one completion under the shipping settings answers a `BenchmarkRun` — prompt and predicted counts and times, the prefill and decode speeds they imply, the settings and field keys it ran under, and the process's peak RSS after it. The real adapter at `src/features/extraction/lib/expo-llm-benchmark.ts` loads the model per run; the pipeline assembles the initial fields and composes the adapter behind its Expo seam, so no surface learns fields to ask for a run.

## The pipeline

The one package permitted to import both the speech and extraction stacks. The pipeline owns the Voice Feature's composed model manifest, the field-list assembly, the merge, the PatchValidator, and the pipeline state machine.

**model manifest**:
`src/features/pipeline/lib/model-manifest.ts`: the Voice Feature's one file list — the speech stack's Whisper and Silero files composed with the extraction stack's Qwen file, in download order. Each entry pins a revision URL, an exact byte count, and a SHA-256 checksum, and the whole carries the one total label the screen shows. The delivery rule is parameterized over it and over a file store, so both stacks share one resumable, verifying download; a file already present and verified counts as a completed entry. The corpus `manifest` is a different word and never refers to it.

**PatchValidator**:
`validateCandidates` at `src/features/pipeline/lib/validator.ts`: the pipeline's judge of one merged candidate set, run after the extraction normalizer has normalized the merged set once. It enforces the field kind (a `line` or `choice` holds no line break; a `paragraph` may), choice membership against the field's supplied options, and the length bound for the field's kind. It never rewrites a value: an accepted value is the candidate's own text, and a rejected value (`RejectedCandidate`) keeps the model's raw emitted text beside a machine-readable reason (`PatchRejectionReason`), which the review sheet shows as "could not read" with no checkbox.

**the field list**:
`assembleFieldList` at `src/features/pipeline/lib/field-list.ts`: the FieldDefs the extraction passes are offered, assembled in the pipeline from the designs package's own exports — its editable field keys and order, `designFieldLabel`, `DESIGN_FIELD_KINDS` (whose paragraph kind derives from each section field's multiline flag), and its Identity grouping — plus the live taxonomy names a caller supplies (`TaxonomyLiveNames`), carried as a choice field's options, never ids. Category and Collection are rule-owned; the model's share is the initial cut `initialLlmFields` assembles (the first short Specification fields), and every other editable field stays out until the measured budget admits it.

**the pipeline state machine**:
`createPipelineReducer` at `src/features/pipeline/lib/pipeline-reducer.ts`, over one assembled field list, driven by `createPipelineDriver` at `src/features/pipeline/lib/pipeline-driver.ts` — the thin bridge that subscribes to the speech engine's settled Transcript and failures and performs the declared start, stop, and extract effects against the injected engine and extractor. A Transcript another surface settled can be handed straight to the passes instead (`transcript-submitted`, the driver's `submitTranscript`): the runId moves on, the rules pass runs at once into `sorting`, and only the extraction is asked for — the engine is never touched, and its facts never enter the submitted run. Edit's review sheet (`use-review-sheet.ts`) is that caller: the dictation slice's settled Transcript submits, pipeline states become the sheet's row batches, and a dismissal dismisses the run. On a settled Transcript the deterministic rules pass runs at once and its rows land while the phase reads `sorting` and the model still reads; the model's candidates then merge with the rule candidates by plain union (`mergeCandidates` at `src/features/pipeline/lib/merge.ts`, disjoint by field authority), normalize once, and validate into `ready`. An extractor failure takes the `degraded` exit — the rule-owned rows only, with `manualFields` naming the model-owned fields to enter by hand; a settled run proposing nothing takes `nothing-to-add`; a speech failure takes `speech-error` with its one sentence. Every outcome names its run id and a dismiss bumps it, so a late result from a dismissed run arrives nowhere.

**the evaluation harness**:
`runEvaluation` at `src/features/pipeline/lib/evaluation.ts`: takes the SHA-256 function as a fifth parameter beside the context, validates `HELD_OUT_SPLIT` against the records before the first replay — refusing a corpus that does not match, listing the violations — then replays each stored record's Transcript through one injected extraction and scores the answers against the gold candidate sets (`evaluateExtractions`). It reports per-field precision and recall — never an average, and null with no denominator — plus record-level all-correct over the corpus and over the held-out split with a Wilson interval, and it states that both-empty fields count as correct for all-correct while entering no precision or recall denominator. Every extraction failure is classified into exactly one of the ten classes of #174 (hallucinated value, omitted value, wrong field, wrong granularity, normalization mismatch, choice mismatch, rejected by validator, truncated or unparseable, echo of the schema or hint, timeout) by the scorer's fixed precedence — normalization, granularity, then `classifyMismatch` — and an explicit abstention on a gold field is a recall miss tracked apart from failures. `formatEvaluationReport` names the Owner, the device, and the split beside the held-out number. The harness reads no audio and loads no model: the replay's extraction is injected, so CI drives it over stored records with a fake.

**the held-out split**:
`HELD_OUT_SPLIT` at `src/features/pipeline/lib/held-out-split.ts`: the ten record names frozen before any prompt tuning, each pinned by the SHA-256 of its canonical stored-Transcript JSON (`canonicalTranscriptJson`), and the manifest is the freeze record of #180. `validateHeldOutSplit(manifest, records, sha256)` refuses a split that is not exactly ten unique names, a name no stored record holds, or a pin a changed Transcript no longer matches; the hash function is injected so the rule stays driver-free. The replay corpus also holds four terse, punctuated captures of the shape Whisper emits (`TERSE_RECORDS`, e.g. "Sleeveless." and "Neckline. low") beside the frozen ten; they join the corpus so the next measurement sees those fragment failures, and they never enter the once-measured split. It is a different manifest from the corpus `manifest` and from the model manifest, and never refers to either.

**the Voice Feature benchmark**:
`src/features/pipeline/lib/benchmark.ts`: the benchmark Edit's diagnostics surface runs, composed by the pipeline because it alone imports both stacks. `initialLlmFields` assembles the initial three short fields from the Design form's own Specification definitions (exported from the designs entry for this consumer), and `createVoiceFeatureBenchmark` wraps an extraction benchmark so a run needs no field list at the surface. `createExpoVoiceFeatureBenchmark` at the pipeline's Expo seam resolves the extraction model file from the composed manifest in the speech delivery's directory; the React entry's provider injects the one benchmark, and composing nothing leaves the strip without a run. The same module holds `VOICE_FEATURE_EXTRACTION_BUDGET`, the shipping extractor's budget, which is the extraction package's one `DEFAULT_LLM_BUDGET` the benchmark probe also measures under — the target device's measured completion deadline and the generation cap its post-prefill affordance buys; `llmBudgetFromBenchmark` returns that deadline and re-derives the cap from a benchmark run's measured prefill and decode rate. `createExpoVoiceFeatureExtractor` composes the shipping extractor under it at the same seam, and the React entry's extractor provider injects the one extractor — composing nothing leaves Edit's Phase A sheet alone and no review sheet opens.

## The speech

**speech engine**:
The speech package's `SpeechEngine` contract: it prepares and releases the resident whisper and VAD contexts, starts and stops one recording, and reports drafts, finals, the settled Transcript, the time limit, and failures through one event channel. The limit is the one automatic ending, and a settled Transcript with no text is the "Nothing heard" notice's one fact; there is no silence event. Every Dictation's transcriber starts with the rendered whisper-lexicon as its initial prompt and chains no previous slice into it, so the whole prompt window stays vocabulary; the options also carry the shipped average-log-probability floor, which drops a segment whisper is unsure of — silence, a pause to think — unless the diagnostics strip turns the floor off, which lasts until it is toggled back. The real engine wraps whisper.rn; CI injects the fake from the speech package's testing entry, so no screen or test names the implementation.

**readiness**:
The Voice Feature's download state, owned by the speech package's `createVoiceReadinessReducer(files)`, built over the delivery's manifest: not downloaded (with any resumable bytes), downloading with the aggregate bytes and each manifest file's own progress, verifying, ready, deleting, or failed. It is the one state the Edit control and the Voice Feature screen read, so a download started on one is visible on the other on return.
_Avoid_: status — the domain glossary owns that word for a Design's standing.

**diagnostics**:
The flag build's record of the last Dictation, one `DictationRun`: audio, activation and first-speech times, finalize time, draft and slice counts, per-slice end reasons, the raw final character count and preview, and the settings used. Every run logs one structured line, and the strip keeps the last run; there is no file and no database row. The strip also keeps the last extraction's `ExtractionRun` — prompt time, decode rate, the model's raw answer, the candidates that survived, every dropped value's reason, and a failed run's stage — as its own dictation fact, forwarded by the review bridge when the pipeline lands one; a dismissed run's late answer never reaches it. The strip's benchmark section runs the pipeline's Voice Feature benchmark on press — one run at a time, its last `BenchmarkRun` kept in the dictation state beside its failure — and every completed run logs one structured `[benchmark]` line carrying the prefill and decode speeds and the peak RSS, so the G0 table is assembled from logcat like the A5 table.
_Avoid_: telemetry, analytics, metrics

**corpus**:
The developer-only A7 folder and its files — one WAV per kept Dictation, the settled Transcript's JSON beside it, and the `manifest.jsonl` the corpus writer appends — picked in Edit's diagnostics strip (`src/features/designs/components/diagnostics-strip.tsx`) and off until a folder is picked: with none, the engine starts with no audio path and a settled Transcript writes no JSON and appends no line. A pick stays for later runs in the visit, a cancelled pick keeps the folder already set, and closing Edit turns WAV recording off again.

**corpus writer**:
`src/features/speech/lib/corpus-writer.ts`: the one A7 corpus rule, over a narrow file store that picks a folder, lists its names, creates a WAV, writes the settled Transcript's JSON beside it, appends manifest lines, and deletes a discarded WAV. It decides the next number — each WAV is `corpus-<n>.wav`, continuing after the highest number the folder holds, so `corpus-001.wav` is first — and what one manifest entry pairs: `record` writes the final Transcript as JSON beside its recording (`corpus-001.json` beside `corpus-001.wav`) and appends the settled WAV's file name beside the expected text, while `discard` deletes the WAV of a run that produced no Transcript. The Expo adapter at `src/features/speech/lib/expo-corpus-writer.ts` supplies the file mechanics, and CI drives the rule with an in-memory folder.

**manifest**:
`src/features/speech/lib/expo-corpus-writer.ts`: `manifest.jsonl` in the picked corpus folder, created on the first settled Dictation that appends a line and appended one JSON line per WAV; each line pairs a WAV's file name as `audio` with its expected text as `text`. It is the corpus's only index — no database row or second file holds the pairing.

**expected text**:
The paragraph the developer types for a recording in Edit's diagnostics strip (`src/features/designs/components/diagnostics-strip.tsx`), saying what that WAV should transcribe to when replayed. The dictation state holds it while a folder is picked, and the manifest line stores it as `text` beside the WAV's file name.

**the whisper-lexicon**:
`src/features/speech/lib/whisper-lexicon.ts`: the design form's own field vocabulary — the labels the form's fields use, authored by the Owner — as one table that `renderWhisperLexiconPrompt` renders into every Dictation's Whisper prompt. The render is one framed glossary ("Fashion design notes: … and description."), never an unframed bare list: the model follows the prompt's style, never instructions written in it. A field's few common values (the Material use role's main, secondary, other) stay recorded beside their term, out of the render. The renderer estimates its own token count conservatively — characters over three, above whisper's BPE for English prose — and the suite holds the render under the ~224-token window whisper keeps, so fields can join without silently evicting the frame. The Owner's rare invented names never join: the live vocabulary is a later half, and invented names cannot be primed anyway.
_Avoid_: vocabulary list, domain word list, prompt words
