---
name: JBDC — Fashion Design Catalog
description: The Atelier Ledger — a warm paper-and-wood design system for one designer's private design catalog.
colors:
  background: "#FFFFFF"
  surface: "#F8F6F2"
  surface-secondary: "#F2EBDD"
  sheet: "#F8F6F2"
  sheet-stacked: "#F2EBDD"
  sheet-stacked-deep: "#E9DFCB"
  foreground: "#292724"
  foreground-secondary: "#6E6A63"
  border: "#E8E5DF"
  wood: "#B38A64"
  wood-foreground: "#292724"
  selection: "#8A6642"
  selection-foreground: "#F8F6F2"
  green: "#687C68"
  green-foreground: "#FFFFFF"
  destructive: "#B94B45"
  destructive-foreground: "#FFFFFF"
  photography: "#242424"
  photography-ink: "#FFFFFF"
  destructive-on-photography: "#E27770"
  overlay: "rgba(0, 0, 0, 0.60)"
  overlay-foreground: "#FFFFFF"
  dark:
    background: "#242424"
    surface: "#303030"
    surface-secondary: "#424242"
    sheet: "#303030"
    sheet-stacked: "#383838"
    sheet-stacked-deep: "#404040"
    foreground: "#F0EEE9"
    foreground-secondary: "#B5B0A7"
    border: "#444444"
    wood: "#D1B18A"
    wood-foreground: "#292724"
    selection: "#8A6642"
    selection-foreground: "#F8F6F2"
    green: "#A4B69A"
    green-foreground: "#242424"
    destructive: "#E27770"
    destructive-foreground: "#242424"
typography:
  display:
    fontFamily: "Cormorant Garamond, Georgia, serif"
    fontSize: "30px"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Cormorant Garamond, Georgia, serif"
    fontSize: "24px"
    fontWeight: 600
    lineHeight: 1.17
    letterSpacing: "-0.025em"
  subtitle:
    fontFamily: "Cormorant Garamond, Georgia, serif"
    fontSize: "20px"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-0.025em"
  title-sm:
    fontFamily: "Cormorant Garamond, Georgia, serif"
    fontSize: "18px"
    fontWeight: 600
    lineHeight: 1.25
  body:
    fontFamily: "DM Sans, -apple-system, Roboto, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.5
  body-sm:
    fontFamily: "DM Sans, -apple-system, Roboto, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.43
  label:
    fontFamily: "DM Sans, -apple-system, Roboto, sans-serif"
    fontSize: "14px"
    fontWeight: 500
    lineHeight: 1.43
  label-sm:
    fontFamily: "DM Sans, -apple-system, Roboto, sans-serif"
    fontSize: "12px"
    fontWeight: 500
    lineHeight: 1.33
  mono:
    fontFamily: "DM Mono, SFMono-Regular, monospace"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.43
  mono-sm:
    fontFamily: "DM Mono, SFMono-Regular, monospace"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.33
rounded:
  sm: "6px"
  md: "8px"
  lg: "10px"
  xl: "14px"
  2xl: "16px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  2xl: "48px"
  grid-gap: "12px"
  screen-margin: "24px"
components:
  button-primary:
    backgroundColor: "{colors.selection}"
    textColor: "{colors.selection-foreground}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    height: "40px"
    padding: "0 16px"
  button-primary-sm:
    backgroundColor: "{colors.selection}"
    textColor: "{colors.selection-foreground}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    height: "36px"
    padding: "0 12px"
  button-outline:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    height: "40px"
    padding: "0 16px"
  button-ghost:
    textColor: "{colors.foreground}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    height: "40px"
    padding: "0 12px"
  button-icon:
    textColor: "{colors.foreground}"
    rounded: "{rounded.md}"
    height: "40px"
    width: "40px"
  button-destructive:
    backgroundColor: "{colors.destructive}"
    textColor: "{colors.destructive-foreground}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    height: "36px"
    padding: "0 12px"
  input:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.md}"
    height: "40px"
    padding: "0 12px"
  card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.xl}"
  card-tile:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.xl}"
    padding: "0"
  badge-confirmed:
    backgroundColor: "{colors.selection}"
    textColor: "{colors.selection-foreground}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.full}"
    padding: "2px 8px"
  badge-in-progress:
    backgroundColor: "{colors.green}"
    textColor: "{colors.green-foreground}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.full}"
    padding: "2px 8px"
  badge-rejected:
    backgroundColor: "{colors.destructive}"
    textColor: "{colors.destructive-foreground}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.full}"
    padding: "2px 8px"
  badge-neutral:
    textColor: "{colors.foreground}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.full}"
    padding: "2px 8px"
  choice-row:
    textColor: "{colors.foreground}"
    typography: "{typography.label}"
    height: "44px"
    padding: "12px 16px"
  choice-row-selected:
    backgroundColor: "{colors.selection}"
    textColor: "{colors.selection-foreground}"
    typography: "{typography.label}"
    rounded: "{rounded.xl}"
    height: "44px"
    padding: "12px 16px"
  filter-status-concept:
    backgroundColor: "{colors.surface-secondary}"
    textColor: "{colors.foreground}"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    height: "44px"
    padding: "0 12px"
  filter-status-in-development:
    backgroundColor: "{colors.green}"
    textColor: "{colors.green-foreground}"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    height: "44px"
    padding: "0 12px"
  filter-status-approved:
    backgroundColor: "{colors.wood}"
    textColor: "{colors.wood-foreground}"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    height: "44px"
    padding: "0 12px"
  filter-status-produced:
    backgroundColor: "{colors.selection}"
    textColor: "{colors.selection-foreground}"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    height: "44px"
    padding: "0 12px"
  filter-status-rejected:
    backgroundColor: "{colors.destructive}"
    textColor: "{colors.destructive-foreground}"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    height: "44px"
    padding: "0 12px"
  list-group:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.xl}"
  section-heading:
    textColor: "{colors.foreground-secondary}"
    typography: "{typography.label-sm}"
  section-index:
    textColor: "{colors.foreground}"
    typography: "{typography.body}"
    rounded: "{rounded.lg}"
  section-index-edit:
    backgroundColor: "{colors.surface-secondary}"
    textColor: "{colors.foreground}"
    typography: "{typography.label}"
    rounded: "{rounded.xl}"
    padding: "4px"
  section-index-edit-active:
    backgroundColor: "{colors.selection}"
    textColor: "{colors.selection-foreground}"
    typography: "{typography.label}"
    rounded: "{rounded.lg}"
  stage-tabs:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.xl}"
    padding: "2px"
  stage-tab-active:
    backgroundColor: "{colors.selection}"
    textColor: "{colors.selection-foreground}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.lg}"
    padding: "4px 0"
  notes-button:
    backgroundColor: "{colors.overlay}"
    textColor: "{colors.overlay-foreground}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.full}"
    height: "36px"
    padding: "0 12px"
  fab:
    backgroundColor: "{colors.selection}"
    textColor: "{colors.selection-foreground}"
    rounded: "{rounded.full}"
    height: "56px"
    width: "56px"
  field-check:
    backgroundColor: "{colors.selection}"
    textColor: "{colors.selection-foreground}"
    rounded: "{rounded.md}"
    height: "40px"
    width: "40px"
  sheet:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.2xl}"
  sheet-stacked:
    backgroundColor: "{colors.sheet-stacked}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.2xl}"
  sheet-stacked-deep:
    backgroundColor: "{colors.sheet-stacked-deep}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.2xl}"
  image-detail:
    backgroundColor: "{colors.photography}"
    textColor: "{colors.photography-ink}"
  dictation-footer:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.foreground}"
    typography: "{typography.label-sm}"
    height: "40px"
  dictation-caption:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.foreground-secondary}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.full}"
    padding: "4px 12px"
  dictation-control:
    backgroundColor: "{colors.selection}"
    textColor: "{colors.selection-foreground}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.full}"
    height: "56px"
    width: "56px"
  dictation-drafting:
    textColor: "{colors.primary}"
    typography: "{typography.label-sm}"
  dictation-sheet:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.foreground}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.2xl}"
  review-sheet:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.foreground}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.2xl}"
  voice-feature-block:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.xl}"
    padding: "16px"
---

# Design System: JBDC — The Atelier Ledger

<!-- impeccable:design-map -->
Name: JBDC — Fashion Design Catalog
Colors: primary: wood #B38A64; secondary: green #687C68; neutral: background #FFFFFF; destructive: destructive #B94B45; primary: selection #8A6642; neutral: surface #F8F6F2 (+16 more in the sidecar)
Fonts: Cormorant Garamond (display, title, subtitle, title-sm); DM Sans (body, body-sm, label, label-sm); DM Mono (mono, mono-sm)
Spacing: xs 4px, sm 8px, md 12px, lg 16px, xl 24px, 2xl 48px, grid-gap 12px, screen-margin 24px
Radius: sm 6px, md 8px, lg 10px, xl 14px, 2xl 16px, full 9999px
North Star: "The Atelier Ledger"
Rules:
- The Ink-and-Paper Rule. Color is state, not decoration. Wood answers what the Owner chose; Sage answers what the work is doing, so a Detail may carry both at once.
- The Detail Ground Rule. The Design detail is the one page that inverts the mat: Unbleached Paper underfoot, Warm Paper for its cards and stage tabs.
- The Two Voices Rule. Cormorant speaks only for titles — the names of screens, designs, and dialogs.
- The Index Line Rule. Every section names itself the same way: a muted label, a Thread Line rule to the edge, and a mono count when it can be counted.
- The Flat-Archive Rule. A surface's importance is read from its tone, never from its shadow.
- The Pill Rule. Pills are for state and selection — badges, counters, toggles.
- The Bounded List Rule. A list of records or choices is one Thread Line box, square outside and rounded inside, its rows divided by a top hairline.
- The Quiet Turn Rule. Motion never announces — it only arrives and leaves, in 200ms or less. The one loop is the drafting thread, which feeds only while the engine drafts and freezes under Reduce Motion.
- The Press Beat Rule. Every press answers on press-in in 120ms: a 0.98 dip under its Kraft wash; a full-width row takes the wash alone and photography takes an ink veil.
- The Separate Exit Rule. The one Status that ends a Design never shares a box with the Statuses that move it onward.
- The Term-Mark Rule. A mark names a noun, and the noun is always spelled out beside it — scissors for Category, layers for Collection, a spool for Material, a ruler for Specification, a compass for Creative direction; never a Status, an action, or decoration.
- The Draft Mark Rule. While the engine drafts the open slice, the sheet's next-sentence slot carries one mark — a spool and "Drafting…" in Sanded Wood, a dashed Muslin Sage thread feeding between them — and nothing else. It is flush with the body's own text: no chip, no fill, no rule. The mark arrives in the finals' fade and short rise, half the travel, carries no word of the draft, leaves in the 90ms exit on the slice's final, and is silent to assistive technology. Its spool is the one non-noun spool: the thread's source, never a term mark and never alone.
- The No-Error-Colour Rule. A missing Voice Feature and a denied microphone are absences, not failures — "Voice not ready" opens the Voice Feature screen and "Microphone off" opens the system settings; the caption slot keeps one muted voice, and no caption — a failed run's included — takes Rejection Red.
- The Review Sheet Rule. What a Dictation proposes is never written unread: the review sheet shows each change as a from → to beside the final Transcript, checked only where the field was empty, and Apply writes the checked subset in one action through the visit's own write. A value that cannot be read says "could not read" and carries no checkbox. A settled sheet with no rows shows no Review stage and offers no Apply: when an extraction ran and found nothing it says "Nothing to add", and when it failed the line naming the fields to enter by hand stands alone.
Elevation:
- Whisper: 0 1px 3px 0 rgba(0,0,0,0.05), 0 1px 2px -1px rgba(0,0,0,0.05)
- Dialog: 0 10px 15px -3px rgba(0,0,0,0.05), 0 4px 6px -4px rgba(0,0,0,0.05)
Don't:
- Don't introduce any accent hue beyond wood, sage, and red.
- Don't lift a card with a shadow heavier than the 5% whisper; no glass, no gradients, no blur backdrops — the single view's details panel may blur only the photography beneath it, and the flag build's dictation footer may blur the form beneath its full-bleed bar.
- Don't set a status in anything but a pill — never a rectangle, a banner, or a colored row.
- Don't mark a single choice with a check; the Deep Wood fill and the ink crossing are its mark. The check belongs to multiple choice.
- Don't use a term mark alone, as a substitute for the name, or for anything that is not one of the Owner's five nouns; it never stands in for a Status's glyph.
- Don't turn the filter's Statuses into a list; they are five named pills, and the ending Status takes its own line below the four that move a Design on.
- Don't fill an empty stage with illustration or icon decoration; the dashed frame is the empty state.
- Don't place persistent paper chrome on a photograph; use the translucent-black pill.
- Don't colour a missing Voice Feature, a denied microphone, a silent recording, or a failed engine run as an error; the caption slot keeps one muted voice.
- Don't fold the flag build's diagnostics strip into the Owner's grammar, or imitate it on an Owner-facing screen; it is developer tooling in the mono voice and stays that way.
- Don't announce a save with a toast or a banner; History is a screen the Owner opens.
- Don't animate an entrance longer than 200ms, or with a spring that bounces.
- Don't add a second pure white or a near-black fill to the paper world; Warm Paper is its one white.
Do:
- Do resolve every color through the slot table in Colors — wood is `primary`, sage is `secondary`, Kraft is `muted`/`accent`.
- Do name every section on one index line: a muted label, a Thread Line rule to the edge, and a mono count when the section can be counted.
- Do read the Library's active filter back as one wrapping row of pills under the control band — one value named, several counted; the default four Statuses show none.
- (+11 more)
Map: src/global.css
Map: docs/design-token.md
Map: GLOSSARY.md
Full: .impeccable/design-full.md (read a section when you need its detail)
