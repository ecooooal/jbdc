# designs — the Design package

One Design's record, the fields the owner edits under two tabs, the Material
uses recorded on it, and the screens that show and edit it. Public entries are
`index.ts` and `react.ts`; everything below is private to the package.

## Where a rule lives

| Question                                                                                                       | File                                                                                 |
| -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Which fields are editable, in what order, and their labels                                                     | `lib/fields.ts`                                                                      |
| The two tab sections Edit and Detail show                                                                      | `lib/sections.ts`                                                                    |
| The Specification and Creative direction field lists                                                           | `lib/specification-fields.ts`, `lib/creative-direction-fields.ts`                    |
| Reading and writing a Design                                                                                   | `lib/records.ts`                                                                     |
| One Design's Material uses, ordered, with Material names resolved                                              | `lib/material-uses.ts`                                                               |
| What a Design is findable by: the stored search text, the names it resolves, and the Library's match condition | `lib/search-text.ts`                                                                 |
| A Status move, the one Event a rejection records, and a later decision                                         | `lib/status-writes.ts`                                                               |
| What an edit changed, which drafts a flush owes, and whether a visit records an Event                          | `lib/design-change.ts`                                                               |
| Role labels, name limits, whitespace-to-null, the one Status label rule                                        | `lib/material-use-role.ts`, `lib/limits.ts`, `lib/optional-text.ts`, `lib/status.ts` |

## One reducer per surface

| Surface                                                                         | Reducer                           |
| ------------------------------------------------------------------------------- | --------------------------------- |
| Edit — the visit: drafts, open row, tabs, Material use panel, close             | `lib/edit-design-reducer.ts`      |
| Edit — Dictation: the band, the control, and the engine facts                   | `lib/dictation-reducer.ts`        |
| The add-Material-use editor                                                     | `lib/add-material-use-reducer.ts` |
| New Design                                                                      | `lib/new-design-form-reducer.ts`  |
| Detail — the status sheet: its open state, the checked row, the rejection draft | `lib/design-detail-reducer.ts`    |

`use-edit-visit.ts` runs the Edit reducer's effects; `use-dictation.ts` runs
the dictation reducer's effects against the injected speech object and
subscribes to its engine; `use-design-detail-surface.ts` runs Detail's status
sheet; `use-design-detail.ts` is Detail's live read.

## The Material use path

`components/material-uses-section.tsx` holds the table whose last row opens the
Add material sheet. `components/material-use-sheets.tsx` renders the visit's one
add-or-edit panel on the shared sheet wrapper, with the New material sheet
stacked above Add material. Both forms only render the visit's panel and send it
what happened. The visit holds the open panel's draft and the stored use a
refusal restores, handles its facts directly, and declares the fields and uses
it changed in one `write-design` effect — not a choice among record functions.
`lib/use-edit-visit.ts` hands those changes to `writeDesign` in `lib/records.ts`,
the one write path: it reads the row and its uses once for the change decision,
then stores the row, its uses, the `search_text` that `designSearchText`
rebuilds from resolved names, and the moved `updatedAt` in one transaction. The
write answers once — `stored` with one outcome per declared change, `refused`
with the field it refused, or `design-missing` — and the visit settles on that
one answer. Each change's outcome folds back into the visit's record of what it
stored, so a refused write leaves the panel's choices on screen and never
reaches that record. At close the visit hands History the row and its uses as it
found them and as the writes left them; History asks `designChange` whether that
is worth an Event. The write asks the same function whether it needs a statement
at all, so it imports no part of History.

## Screens and pieces

- `components/edit-design-screen.tsx`, `components/design-detail-screen.tsx` — the two screens.
- `components/dictation-control.tsx`, `components/dictation-sheet.tsx` — Edit's flag-build microphone, its peekable recording sheet, and the live and settled text.
- `components/diagnostics-strip.tsx` — Edit's flag-build diagnostics: the last run's one mono line collapsed, and its times, counts, slice ends, raw final text, settings, the four switches for the next run, and the corpus section expanded.
- `components/section-tabs.tsx` — Detail's section index: two full-width label halves on the shared Tabs root, the open one inked over a wood rule on the shared hairline; Edit keeps its filled bar.
- `components/new-design-form.tsx` — create: name, then the one Category and Collection sheet.
- `components/field-rows.tsx` — one section's read-first rows; `form-field.tsx` is a single labelled input.
- `components/taxonomy-field.tsx` — one Category or Collection list: its label, the picker's shell, and the surface's own action beneath it; `choice-sheet.tsx` — the picker trigger and its stacked choice sheet; `material-use-role-picker.tsx` — the Role choice.
- `components/new-taxonomy-form.tsx` — the New category and New collection sheets, stacked above the create form's taxonomy sheet.
- `components/material-uses-table.tsx` — the rows Detail and Edit share; Edit adds the pencil column and the last `Add material` row.
- `components/material-uses-section.tsx` — Edit's Materials block: the uses table, whose last row opens the Add material sheet.
- `components/material-use-sheets.tsx` — the Add material and Edit material sheets, with the New material sheet stacked above Add.
- `components/add-material-use-form.tsx`, `edit-material-use-form.tsx`, `new-material-form.tsx` — the three Material sheets' bodies.
- `components/design-status-badge.tsx` — a Status badge. The hero image and its journey belong to the `images` module's gallery; Detail composes `DesignGallery` above its text.
- `components/status-sheet.tsx` — Detail's status sheet: the offered Statuses with the current one checked, and the rejection form Rejected expands. It only renders the surface's state and sends it what happened.
- `components/decision-fields.tsx` — the optional Reason and Potential improvements fields the rejection form and the later decision sheet share.
