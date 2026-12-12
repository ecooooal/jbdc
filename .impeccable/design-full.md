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

## Overview

**Creative North Star: "The Atelier Ledger"**

JBDC is one designer's private catalog of her own clothing designs, and the interface reads as her bound studio notebook: warm paper surfaces, a wood-toned accent for the things that matter, serif titles like specimen labels. The photography is the artwork; the chrome is the furniture around it. The feel is warm, unhurried, precise — a working archive, not a showcase.

The system is quiet archival. Depth comes from paper tonal steps and hairline borders, never from shadow play; press feedback is a tonal shift, not a bounce; motion is a short fade that honors the system Reduce Motion setting, with one small zoom-fade into a design's Detail. Color is spent on meaning only: Sanded Wood carries the marks that say chosen — the selected thumb, the Detail section rule, the radio and checkbox — and the filter's Approved pill is the one label it fills, under ink; its deeper Deep Wood fills the labelled primary action, the chosen row, and the pill of finished work; Muslin Sage marks work in progress and focus; and Rejection Red marks what did not proceed. Everything else is paper and ink.

Photography has its own surfaces: the design pager's 3:4 near-black plate, the full-screen near-black image detail, and Kraft mounts where a cover is missing. The pager fits the whole image inside its stage. The paper world never floats over a photograph; two surfaces alone may blur — the single view's details panel, which blurs only the cover beneath it, and the flag build's dictation footer, which blurs only the form beneath its full-bleed bar. Chrome over a photograph is a translucent-black pill with white ink.

The palette is live in `src/global.css`; Cormorant Garamond 600, DM Sans 400/500/700, and DM Mono 400 are bundled at the root. `docs/design-token.md` records the core paper and accent values.

**Key Characteristics:**

- Paper tonal hierarchy — Warm Paper page, Unbleached Paper cards, Kraft Layer mounts — instead of shadows; the Design detail alone inverts the mat, Unbleached Paper underfoot and Warm Paper for its cards
- Cormorant Garamond titles over DM Sans body; DM Mono for dates, ids, measurements, constants
- Two accents with fixed meanings: Sanded Wood for the marks that carry selection, its deeper Deep Wood for selected fills, the finished-work pill, and labelled primary actions; Muslin Sage for in-development and focus; red is rejection and destruction only
- The atelier's term marks — scissors for Category, layers for Collection, a spool for Material, a ruler for Specification, a drafting compass for Creative direction — sit in Faded Thread beside the name they belong to, never instead of it
- Hairline Thread Line borders everywhere; dashed frames are the signature for empty attach points and missing covers
- One bounded list and one index line make every section read alike: a Thread Line box with its rows divided by hairlines, and a muted label that runs a rule to the edge with an optional mono count
- The Library's filter turns its five Statuses into icon-led colored pills — the four that move a Design on in a 2×2, Rejected on its own line under a leader rule
- Photography leads on fixed stages: a 3:4 inset journey pager that fits the whole image, 4:5 Library covers, 3:4 journey thumbs
- Presses answer in 120ms, state changes in 150ms, and every arrival and exit stays under 200ms, honoring Reduce Motion; nothing bounces, and the one loop is the drafting thread, which freezes under Reduce Motion

## Colors

A warm, low-saturation paper palette whose only saturated voices are two accents with fixed meanings, plus a near-black photography ground with its own white-ink chrome.

### Primary

- **Sanded Wood** (`wood`, #B38A64 light / #D1B18A dark): the single primary accent. Marks rather than labels: the selected thumb's mark, the Detail section rule, the radio and checkbox marks, and every selection mark that is not a fill. The filter's Approved pill is its one filled label — the 14px label and the pill's ink sit on the mid-tone at a readable contrast, and the choice is deliberate because the five Statuses must stay distinguishable at a glance. Every other labelled fill is Deep Wood. Rare by design — well under 10% of any screen.
- **Deep Wood** (`selection`, #8A6642 both schemes): Sanded Wood one shade deeper, the fill under selected text in light and dark alike: the selected stage tab, Edit's selected section tab, the Approved and Produced status badge, the chosen row in a choice or status sheet, the Library's FAB, and every labelled primary action. It exists because a mid-tone wood cannot carry either its own ink or a light ink at 12px, which is what a button's or a badge's label is; the deeper fill takes Unbleached Paper text at 4.8:1. It is not a second accent, and it never appears as a half-tone or a gradient.

### Secondary

- **Muslin Sage** (`green`, #687C68 light / #A4B69A dark): work in progress and active state. The In Development status badge and the focus ring; active and selected marks where wood is not already the selection. White text on it in light mode, ink in dark.

### Tertiary

- **Rejection Red** (`destructive`, #B94B45 light / #E27770 dark): rejection and destruction only — the Rejected status badge, destructive actions, armed delete rows, and error text. Never decoration.

### Neutral

- **Warm Paper** (`background`, #FFFFFF light / #242424 dark): the page behind everything. Pure white in light mode is deliberate: it is the mat the archive sits on, not a SaaS canvas. The Design detail is the one page that gives its ground to Unbleached Paper and hands the cards Warm Paper, so the record reads as a sheet laid on the mat.
- **Unbleached Paper** (`surface`, #F8F6F2 / #303030): every resting surface content sits on — cards, tiles, sheets.
- **Kraft Layer** (`surface-secondary`, #F2EBDD / #424242): the inset group one step into a surface — form sections, field tables, image placeholders, the trough under Edit's section bar.
- **Sheet Stack** (`sheet`, `sheet-stacked`, `sheet-stacked-deep`; #F8F6F2 → #F2EBDD → #E9DFCB light, #303030 → #383838 → #404040 dark): the plate a sheet is drawn on. The base is Unbleached Paper; each sheet opened above it takes one step of tone, so a stack reads as depth without a shadow.
- **Ink Thread** (`foreground`, #292724 / #F0EEE9): primary text — the ink of the ledger.
- **Faded Thread** (`foreground-secondary`, #6E6A63 / #B5B0A7): secondary text — labels, meta lines, counts, quiet descriptions, placeholders.
- **Thread Line** (`border`, #E8E5DF / #444444): hairline borders, row dividers, and input strokes.
- **Photography Ground** (`photography`, #242424): the near-black ground under the full-screen image detail and the pager plate. It exists only on the photography surface.
- **Photography Ink** (`photography-ink`, #FFFFFF): white text and glyphs on the photography ground.
- **Photography Red** (`destructive-on-photography`, #E27770): Rejection Red on Photography Ground. The near-black ground takes the lifted red — the light scheme's #B94B45 reaches only 3.1:1 there, under the readable floor — so armed deletes, failed removals, and other destruction on the photography ground stay legible in both schemes.
- **Photography Overlay** (`overlay`, rgba(0, 0, 0, 0.60)): the translucent pill behind stage, position, note, and notes-count chrome over an image, and the scrim behind a floating sheet.
- **Overlay Ink** (`overlay-foreground`, #FFFFFF): text and glyphs on a photography overlay pill.

The dark scheme is the same ledger by lamplight: paper goes near-black, accents lift instead of saturate, and Ink Thread becomes warm off-white. Both schemes are first-class; every screen is designed and checked in both.

The code's shadcn-style slot names resolve to this palette:

| Code slot | Resolves to |
| --- | --- |
| `background` | Warm Paper |
| `foreground`, `card-foreground`, `popover-foreground` | Ink Thread |
| `card`, `popover` | Unbleached Paper |
| `sheet`, `sheet-stacked`, `sheet-stacked-deep` | Sheet Stack, base through two steps |
| `muted`, `accent` | Kraft Layer |
| `muted-foreground` | Faded Thread |
| `primary` | Sanded Wood |
| `primary-foreground` | Ink Thread on wood |
| `selection` | Deep Wood |
| `selection-foreground` | Unbleached Paper on Deep Wood |
| `secondary` | Muslin Sage |
| `secondary-foreground` | White (light) / ink (dark) on sage |
| `destructive` | Rejection Red |
| `destructive-foreground` | White (light) / ink (dark) on Rejection Red |
| `border`, `input` | Thread Line |
| `photography` | Photography Ground |
| `photography-ink` | Photography Ink |
| `destructive-on-photography` | Photography Red |
| `overlay` | Photography Overlay |
| `overlay-foreground` | Overlay Ink |

### Named Rules

**The Ink-and-Paper Rule.** Color is state, not decoration. Sanded Wood = the marks that carry selection, and the filter's Approved pill; Deep Wood = every other labelled fill — the primary action, the chosen row, the finished-work pill; Sage = in-progress, active, and focus; Red = rejection and destruction. Wood answers what the Owner chose and Sage answers what the work is doing, which is why a Detail can carry both at once and why the two are never swapped. No third accent hue ever enters the system; everything else is paper and ink.

**The Overlay Exception.** Over photography, persistent chrome is a translucent-black pill (`rgba(0,0,0,0.6)`) with white text; muted text runs at 60% white, hairlines at 15%, fills at 10%, and unselected strokes at 40%. A menu or sheet the Owner deliberately opens may be paper; chrome that merely sits on the image may not. The same overlay tone is the scrim behind a sheet, and a dialog dims the page on 50% black; those scrims are the only black over paper.

**The Detail Ground Rule.** The Design detail is the one page that inverts the mat: Unbleached Paper underfoot, Warm Paper for its cards and stage tabs. No other screen changes ground, and the inversion is light and dark alike.

## Typography

**Display/Title Font:** Cormorant Garamond, 600 only (with Georgia, serif)
**Body Font:** DM Sans, 400 / 500 / 700 (with system sans)
**Mono Font:** DM Mono, 400 (with system monospace)

**Character:** A serif that speaks only when something is named; a humanist sans that does all the reading work; a mono that keeps the record honest. Titles read like specimen labels in a ledger; body copy stays quiet and unstyled so the images dominate.

### Hierarchy

- **Display** (Cormorant, 600, 30px, 1.25, −0.025em): the Design's name on the single-view empty plate — the page's content when there is no cover.
- **Title** (Cormorant, 600, 24px, 28px leading, −0.025em): the History and New design screen titles, a Design's name on Detail and in the single view's panel, and a Library tile's name, which keeps the tight 28px lead to sit closer to its Status pill.
- **Subtitle** (Cormorant, 600, 20px, 1.25, −0.025em): the Detail and Edit headers, empty-state headings, other second-order titles, and the Voice Feature block's name on its screen.
- **Title-small** (Cormorant, 600, 18px, 1.25): sheet and dialog titles.
- **Body** (DM Sans, 400, 16px, 1.5): descriptions, recorded values, notes, prose.
- **Body-small** (DM Sans, 400, 14px, 20px leading): meta lines, secondary copy, muted values.
- **Label** (DM Sans, 500, 14px, 20px leading): field labels, button text, stage names, materials.
- **Label-small** (DM Sans, 500, 12px, 16px leading): badges, counts, stage tabs, micro-labels.
- **Mono** (DM Mono, 400, 14px, 20px leading): dates, ids, measurements, constants — anything read as data rather than prose.
- **Mono-small** (DM Mono, 400, 12px, 16px leading): note dates and other micro-data.

The roles are code, not convention: `display`, `title`, `subtitle`, `titleSm`, `body`, `bodySm`, `label`, `labelSm`, `mono`, and `monoSm` are the `Text` variants, and the four serif roles set their own heading role for assistive technology.

### Named Rules

**The Two Voices Rule.** Cormorant speaks only for titles — the names of screens, designs, and dialogs. Anything the Owner reads as information is DM Sans; anything read as data is DM Mono. Cormorant body text is forbidden.

## Layout

Portrait, phone-first, native stack navigation with OS headers hidden — every screen owns its header. The Library opens on its control band and no screen title: one outlined Group button names the current grouping at the leading edge — a small muted "Group" label above `Design` or `Collection` — with the enabled Search and Filter actions and the settings gear on the same row; the gear opens the Density and Dark mode switches. The Group button opens the menu that carries the Group by radio. Detail names the Design's Collection over its Category, with the actions menu opposite; Edit and History carry a ghost back chevron and their names in the serif voice. The flag build's Voice Feature screen is the one screen that names nothing above its content — its header carries the chevron alone, and its single block names the feature in the serif voice. Content lives inside safe-area insets on every screen, with a 24px side margin, 24px section rhythm, 16px list rhythm, and 48px of breathing room at the end of every scroll.

The Library grid is density-driven, not breakpoint-driven: the Owner chooses the Library's density from the settings menu (persisted) — the single view at 1, or two designs per row — and the card width derives from the current viewport, so rotation reflows card width without ever breaking the column count. There are no Library breakpoints; density is a user decision, not a width decision. Four-up is not offered: a tile that narrow cannot hold the Design's name and Status pill at the type floor.

Grouping is the Owner's second arrangement decision, made inside the Group menu: the Library shows one flat stream, or sections under their Collection labels with a 12px gap between tiles and a 24px gap between sections. The single view walks the same ordered list, holding the top-right corner with its position pill while the panel holds the bottom. The floating action button keeps its corner at every density and on every filtered result; the single view's panel leaves that corner clear, and the grid reserves 68px (56px button + 12px gap) below its last row.

Forms are plain Warm Paper: each field sits under its own label in the muted voice and is stroked with Thread Line, with no card wrapper to fill. Where records share a list, one bounded box groups them — Edit's section rows, the Material uses table, the Taxonomy screen's two lists, the filters, and History's entry cards — and a missing value reads `Not set` rather than vanishing. The Taxonomy screen heads each of its two lists with that term's mark beside the serif name, so Category and Collection are told apart before a row is read; each row keeps its label, its mono count, and its trailing trash. The Design detail alone stands on Unbleached Paper and puts its stage cards back on Warm Paper. The create form and Edit open as full screens, and each form ends in 48px of breathing room above the keyboard. The create form reads Category and collection as that same outlined block and opens the same taxonomy sheet from it, so a list reads identically whether a Design is being created or edited. It closes on a ghost Cancel and a primary Create design at the foot of the form; the primary stays enabled, and a refused name shows the write's sentence above the form while the form stays open.

Every section names itself the same way: a muted label in Label-small, a Thread Line rule running to the edge, and — when the section can be counted — a mono count at the far end. The Library's Collection headers, the filter's facets, and Detail's Materials block share this one index line, so a section looks like a section wherever it appears. The line is not a card header; it sits directly on the page or above its bounded list, with one small step (8–12px) between the line and what it names.

The filter sheet is the one surface that gives its lists their own heights: its title and its Done row are pinned, and between them the two facet boxes take the room their rows need, sharing what is left rather than drawing a framed void. On a short, wide window the five Statuses sit in a leading column beside the two lists; on a normal portrait phone they stack above them. A long facet scrolls inside its own box, and a count on its index line says how much sits below the edge.

### Named Rules

**The Index Line Rule.** Every section names itself the same way: a muted label, a Thread Line rule to the edge, and a mono count when the section can be counted. The Library's Collection headers, the filter's facets, and Detail's Materials block are one component, not three habits.

## Elevation & Depth

Quiet archival: depth is read from tone, not shadow. The three paper steps (Warm Paper → Unbleached Paper → Kraft Layer) plus Thread Line hairlines carry all hierarchy. Shadows are a 5% black whisper — `0 1px 3px 0 rgba(0,0,0,0.05), 0 1px 2px -1px rgba(0,0,0,0.05)` on resting cards, buttons, inputs, and selects; the centered dialog, its alert, and the menus that open above the page lift further (`0 10px 15px -3px rgba(0,0,0,0.05), 0 4px 6px -4px rgba(0,0,0,0.05)`). Nothing floats to demand attention.

### Shadow Vocabulary

- **Whisper** (`0 1px 3px 0 rgba(0,0,0,0.05), 0 1px 2px -1px rgba(0,0,0,0.05)`): resting cards, buttons, inputs, and selects — barely there.
- **Dialog** (`0 10px 15px -3px rgba(0,0,0,0.05), 0 4px 6px -4px rgba(0,0,0,0.05)`): the centered dialog and alert, and the dropdown menus that open above the page — the deepest point in the system.

### Named Rules

**The Flat-Archive Rule.** A surface's importance is read from its tone, never from its shadow. If a shadow exists at all it stays ≤ 5% black; glass effects, large blurs, and decorative drop shadows do not enter this system — the one exception is the dictation footer's bar, named below. A sheet opened above another takes one tone step deeper in light and one step lighter in dark, so the stack reads as depth in both appearances without gaining a shadow.

**The Blur Carve-Outs.** Two surfaces may blur: the single view's details panel over the photography directly beneath it — a frost at intensity 50 over a 60% paper panel — and the flag build's Edit dictation footer over the form directly beneath its full-bleed bar, under an 80% Unbleached Paper veil with one top Thread Line, inert, for as long as that footer is mounted. No other card, sheet, menu, or control blurs; nothing blurred sits over paper except that bar.

## Shapes

Soft specimen-jar geometry: corners ascend with size — 6px on small details, 8px on buttons and inputs, 10px on compact thumbs, tabs, and segmented controls, 14px on cards, sections, dialogs, menus, and bounded lists, 16px on all four corners of a floating paper sheet. Status is always a full pill (9999px). A bounded list is one Thread Line box, square outside and rounded inside, with its rows divided by a top hairline — the first row carries none — so a row's wash and its chosen fill take the box's corners instead of painting past the plate. The dashed frame is the system's plate signature: an empty stage, an add-image card, a missing cover, the pager with no image, and every bottom sheet's inset frame draw it — a plate that holds nothing is a hole drawn as a hole, never decorated over. The frames that state an absence — a missing cover, an empty pager, a sheet's plate, a loading gallery — use Faded Thread (4.5:1 on Kraft) rather than the Thread Line hairline so the state is readable; the add card and a missing thumb, which invite a press rather than report a state, use the quieter Thread Line.

Photography keeps a fixed stage: 4:5 for Library covers on tiles, 3:4 for the inset pager plate and for journey thumbs, and the image detail fits the whole image inside a bounded stage. On the pager the stage is fixed and the image is fitted whole inside it — a 3:4 image fills the plate, while a taller or wider reference keeps every edge on the photography ground. The layout never stretches to the image.

### Named Rules

**The Pill Rule.** Pills are for state and selection — badges, counters, toggles. Rectangles are for containers and controls. A pill never carries a sentence; a rectangle never carries a status.

**The Bounded List Rule.** A list of records or choices is one Thread Line box, square outside and rounded inside. Its rows divide with a top hairline and the first row carries none, so a list can start and end flush with the plate while any row's press wash or chosen fill still stops at the box's corner. A list that isn't bounded by that box isn't a list; it is prose.

## Motion & Micro-interaction

Motion is quiet and decelerating, and it runs on four beats. The press beat is 120ms: a button darkens to 90% on the system press state, and every control that dips (0.98) does so while its wash arrives. The state beat is 150ms: a chosen fill, check, and ink crossing turn together, and a control that mounts already chosen does not play its fill at all. The selection beat is 180ms: the journey rail's Deep Wood fill travels to its tab on one strong ease-out. The quiet beat is 200ms and caps every arrival and exit; an exit releases in 90ms so the outgoing content leaves before the incoming content settles.

Overlays fade in over 200ms and out over 150ms; the dictation dock rises one peek under a 200ms fade as it mounts; the stage row opens and closes on the shared 200ms linear layout transition; a sheet settles in 200ms; and switching a section cross-fades the incoming section in 200ms while the switcher's mark settles in 150ms — Detail's wood rule, Edit's Deep Wood fill. The journey counter's stage word cross-fades with a 6px downward settle when the pager crosses into another stage. The Voice Feature's download fill is the one value that only grows: it travels on a clamped spring, so the running amount never bounces past its own percent.

The Library's tile is the one control that holds its press: a 0.98 dip with a Kraft wash at half strength, held 120ms before the Detail route opens. The single view over a photograph swaps that wash for a 5% ink veil, because Kraft would blot the image; its coverless plate takes the Kraft wash like any paper control. Edit's editable rows take the tonal wash alone — no dip, no scale, no held timer — because a full-width row that scaled would read as the screen squishing. A sheet's choice rows add the 0.98 dip to their wash, and the card closes on press-out. The delete control adds the same 0.98 dip to its tonal wash, and its first press replaces the trash with the confirm word in a 160ms cross-fade while the button's width settles around it.

The world has one ease-out, `cubic-bezier(0.23, 1, 0.32, 1)` — the strong end of the curve, so a control answers at the press rather than easing in after it. Nothing bounces and nothing moves for decoration; the one loop is the drafting thread, chrome that reports the engine at work and freezes under Reduce Motion. Every route keeps the platform's default screen transition; the Library's Detail arrival is the one override: the screen fades while its content settles from a 0.96 zoom, in 200ms, on that route only. Reduced motion keeps every tonal and opacity change, drops the dips and the travel, and resolves the rest on the spot.

### Named Rules

**The Quiet Turn Rule.** Motion never announces — it only arrives and leaves, in 200ms or less. The one loop is the drafting thread, which feeds only while the engine drafts and freezes under Reduce Motion. Every animation honors the system Reduce Motion setting with a crossfade or an instant cut.

**The Press Beat Rule.** Every press answers on press-in, inside 120ms: a 0.98 dip with a Kraft wash. A full-width row takes the wash alone, and over photography the wash is a 5% ink veil. Reduced motion keeps the wash and drops the dip.

## Voice & Content Strategy

- **Tone of voice:** Frank, first-person, precise — the Owner's own voice, as recorded in PRODUCT.md. No exclamation marks, no marketing warmth, no filler.
- **Capitalization:** Sentence case everywhere — titles, buttons, labels — except the Status vocabulary, whose Title Case labels (Concept, In Development, Approved, Produced, Rejected) are fixed by `GLOSSARY.md`.
- **Terminology:** `GLOSSARY.md` is canonical and binding (Design, Specification, Creative Direction, History, Status, Material use, Library, Owner, Image note). A term not in it is not a term; its avoid-lists apply (never "photo" for an Image, never "user" for the Owner).
- **Button and action labels:** Verb phrases naming the outcome — "Create a design", "Add images to Prototype", "Save note". Never "OK", "Submit", or "Done" alone.
- **Empty, loading, and error states:** One quiet line plus one action. An empty catalog reads "The library is empty" / "Designs you add will appear here." with "Create a design". A filter that matches nothing reads "No designs match" / "Try a different search or filter." with the one action that clears what is active — "Clear search" when only the query is set, "Clear filters" when only facets are, and "Clear filters and search" when both are. The default filter over a catalog of only rejected Designs reads "No active designs" / "Rejected designs are hidden." with "Show all statuses", which selects all five. The empty Trash reads "Trash is empty" / "Designs you remove will appear here." with "View the library". A facet with nothing to offer reads one quiet line — "No collections yet." / "No materials yet." — and an empty list row reads "No materials added" or "No notes on this image." A missing value reads "Not set"; History with no entries reads "Nothing has changed yet."
- **Attach results:** One line under the stage tabs, in the muted voice, never a toast. "That image is already on this design." or "{n} of those images are already on this design." counts a skipped duplicate; "Camera access is off. Allow it in Settings." says the permission was refused; "The images could not be added." says the write failed. A skipped duplicate is a count, not a failure. The one error that stays on screen is the image detail's "The image could not be removed.", in Photography Red beside Remove.
- **Destruction:** Notes and Material uses delete in two steps: the first press replaces the trash with the confirm word — "Delete" or "Remove" — as a Rejection Red button, and the second press deletes. An image asks its one question — "Remove this image and its notes?" — with Keep and Remove. A taxonomy delete and a permanent Trash delete share one confirm sheet: the title in the serif voice — "Delete category?", "Delete permanently?" — the sentence that says what the action destroys, a ghost Keep, and one red confirm named after its object. A Status move that ends a Design is one red "Reject design" action, not the two-step row.
- **The Voice Feature's readiness:** One status line on the block — "Not downloaded", "Downloading {x} of 662 MB", "Verifying", "Ready offline", "Deleting", "Download failed" — with the running amount in tenths of a megabyte, and one determinate bar per model file beneath it while downloading. A failure reads the delivery's one sentence, or "The Voice Feature did not finish. Try again." Delete asks on the shared sheet: "Delete the Voice Feature?" / "This removes the Voice Feature from this phone. You can download it again." No model name appears anywhere in the interface.
- **Decisions:** the dated detail block reads `Latest decision · Nov 28, 2026`, then `Rejected · {reason}` (or `Rejected · no reason recorded`) and `Potential improvements: …`. Its action is "Add a decision"; the sheet saves with "Save decision", disabled while both fields are empty.
- **Numbers, dates, and units:** Short dates via the system formatter ("Nov 23, 2026"); History entries add hour and minute; note dates use the mono face. Saves are never announced — no toasts, no banners; History is a screen the Owner opens.

## Components

The library is uniwind + rn-primitives with shadcn-style slot names; every color below resolves through the slot table in Colors.

### Buttons

- **Character:** Calm, workmanlike, never loud.
- **Shape:** Rounded rectangle (8px), 40px tall, 8px internal gap, icon 20px; the small size is 36px tall and the large size 44px.
- **Primary:** Deep Wood fill with Unbleached Paper text, 16px horizontal padding. Sanded Wood stays for the marks — the selected thumb, the section rule, the radio and checkbox — because a 14px *light* label on its mid-tone sits at the edge of legibility; the filter's Approved pill is the one filled label it carries, and it uses ink rather than cream.
- **Press:** Instant tonal shift — primary darkens to 90%. Disabled is 50% opacity.
- **Outline / Ghost / Icon:** Thread Line border on Warm Paper; ghost and icon variants are transparent until pressed, when they take the Kraft tint. Icon buttons are 40×40. Destructive is Rejection Red with white in light and ink in dark.
- **Delete:** the one destructive control: a 16px trash glyph in a 40×40 ghost icon button, Faded Thread at rest. On the first press the glyph is replaced by the confirm word — "Delete" or "Remove" — in a Rejection Red destructive button, and that same button deletes on the second press. No delete fires on the first press, and no separate cue pretends to be the button.

### Status badges

- **Character:** The system's state vocabulary, worn as a pill.
- **Shape:** Full pill, 2px 8px padding, Label-small type. Concept wears the 1px Thread Line hairline; the filled variants carry no visible border.
- **Variants:** Approved and Produced (Deep Wood + Unbleached Paper ink), In Development (Muslin Sage + white in light, ink in dark), Rejected (Rejection Red + white in light, ink in dark), Concept (no fill of its own + Ink Thread + Thread Line hairline, so it reads on whatever paper holds it).
- **Not the filter pills:** The badge states where a Design is and keeps both finished Statuses on Deep Wood. The filter's Status control is a different component: it offers all five as selection pills and gives each its own color, with Approved on Sanded Wood, so the facets read at a glance. Do not collapse the two.

### Tabs & toggles

- **Library controls:** One outlined Group button leads the band: a small muted "Group" label above the current value, `Design` or `Collection`, opening the menu that holds the Group by radio between the flat Design stream and Collection sections. A 48×48 outlined gear after the paired Search and Filter opens the settings menu: Density, a switch drawn as one rectangle and two columns in one outlined shell, then Dark mode, the same shell with a sun and a moon. The side showing the current state takes the Kraft fill, each row is a 48dp target with its switch trailing, and toggling either keeps the menu open. Search and Filter share one outlined shell, each a 48×48 ghost action that opens its sheet; both act at once, with no disabled styling and no "Coming soon" hint.
- **Section tabs:** Detail sets them as a two-column index across the sheet: the open label in Ink Thread over a 2px Sanded Wood selection rule, the other in Faded Thread over the shared Thread Line hairline. Each half is the tab's whole target, and a press takes the Kraft tint. Each tab leads with its term mark above the label — a ruler for Specification, a drafting compass for Creative direction, in Faded Thread that takes the selected ink. Edit sets the same two sections on one Kraft trough with the open segment filled solid Deep Wood under Unbleached Paper ink; a press fades that fill in rather than tinting the segment, and the same mark sits above the label at the small optical size, crossing to Unbleached Paper ink once the fill arrives. Both mark the switch by fading their wood rule or their fill in 150ms, and both switch one record in place. At an accessibility text scale of 1.5 or more the halves can no longer hold their labels, so both switchers stack one section per row; no label ever breaks inside a word.

### Term marks

The atelier's own tools name the nouns the Owner manages: scissors for Category, stacked layers for Collection, a thread spool for Material, a ruler for Specification, a drafting compass for Creative direction. A mark is 16px, or the 14px small where it must sit inside a compact control — a field's label, Edit's filled segment, a settings row. It is Faded Thread at rest. It always sits beside the name it belongs to — above a section tab, before a form label, before a filter facet's index line, beside a taxonomy heading, before a menu row's label — never alone, never as the only cue, and it carries no accessible text and no press of its own. On a selected surface it takes that surface's ink: Ink Thread on Detail's open section, Unbleached Paper on Edit's filled segment. The two taxonomy marks are the one place a pair rides together, on the settings menu's Categories and collections door, because that route manages both lists. No term mark repeats a Status's glyph.

**The Term-Mark Rule.** A mark names a noun, and the noun is always spelled out beside it. Scissors, layers, spool, ruler, and compass belong to Category, Collection, Material, Specification, and Creative direction — never to a Status, an action, or decoration.

### Cards

- **Character:** Paper mounts for photography and records.
- **Corner style:** 14px (10px for thumbs, tabs, and the pager plate).
- **Background:** Unbleached Paper with a Thread Line hairline and the whisper shadow.
- **Structure:** Cover-first tiles — a 4:5 image block on top, then the Design's name in the title face and the Status pill at the bottom; the grid leaves taxonomy to the single view. A rejected Design wears the same tile with its Rejected Status pill; the reason lives only on Detail's decision block.
- **Press:** Whole card is the button; pressed cards dip to 0.98 and take a Kraft wash at half strength, held 120ms before Detail opens. The single view swaps the Kraft for a 5% ink veil over photography.

### Choice rows

The one row a bounded list is built from — a picker's option, the Status sheet's Statuses, the filter's Collections and Materials, and the Taxonomy screen's entries. It is 44dp tall, 16px gutter, 12px between the label and its mark, with the box's top hairline above every row but the first and the box's rounded corners on the first and last. Chosen, it takes the Deep Wood fill under Unbleached Paper ink in 150ms; a single choice changes only its ink and weight, while a multiple choice adds the trailing check and marks itself as a checkbox. A disclosure row carries a chevron instead and takes the Kraft tint while it is open. The row dips to 0.98 under its press wash — Kraft when unchosen, a 10% ink veil when chosen — and keeps its role: a single choice is a button with a selected state, a multiple choice a checkbox with a checked state. The row that names an absence — a picker's clear line — reads in Faded Thread until it is chosen.

### Inputs / Fields

- **Style:** Thread Line stroke on Warm Paper, 8px radius, 40px tall, DM Sans body type; the placeholder is Faded Thread, at half strength on native and at full strength on web, and the field's own label always carries the name, so a placeholder is never the only label.
- **Field labels:** A field that picks one of the Owner's lists leads its label with that term's mark, six points before the name — scissors for Category, layers for Collection — because the two pickers look identical in a form and the mark tells them apart before either value is read. Every other field keeps its plain label.
- **Focus:** On web, the stroke shifts to Sage with a 3px 50% Sage ring; native fields carry no glow.
- **Disabled:** 50% opacity. Errors sit beneath the field in Rejection Red, 14px.
- **Read row:** Edit reads every field before it opens. The value sits as text with one trailing 16px pencil in Faded Thread — top-right on the name and description blocks, after the value on a Specification or Creative direction row — and a press takes the Kraft press wash on press-in, released on press-out, with no dip, no scale, and no held timer. A value that wraps keeps its pencil on its first line, and a row that cannot change carries neither pencil nor wash.
- **The blocks:** The name is an outlined block — Thread Line, the field radius, 16px padding, the name in the title voice and the pencil top-right — and opening it swaps in one Input in the same footprint; Description is the same block in Body type. Category and collection is one outlined block, 12px under the Status pill, showing the combined summary or "No category or collection", and it opens the taxonomy sheet. Each block is named 8px above it in the muted voice — "Design name", "Category and collection", "Description" — so a filled block never reads as an unlabelled field; the Category label takes 12px under the Status pill, and the Description label 16px under the Category block. Status is the exception the grammar never touches: a pill alone on its line, outside every outline and outline group, 8px under the name block, with no pencil, no press, and no destination.
- **Keeping the keyboard:** Each row's Input is mounted underneath from the start, hidden but focusable, so a press moves focus into the next row before the previous one unmounts. Moving between text rows keeps the keyboard up; opening a sheet, leaving the screen, or switching section tabs may dismiss it.
- **Settling the row:** An open text row ends on its one check — a 40px Deep Wood square carrying a 20px check in Unbleached Paper, set after the field and aligned to its right edge. It is never laid over the text and never floats: the field keeps its full width, and the check takes the line beneath it. Its press only lowers the keys — the field's own blur writes what it holds, so the check adds no second Save.

### Menus and dialogs

- **Actions menu:** The Detail's kebab opens the History and Edit routes and Change status on Unbleached Paper at 8px radius with the Dialog shadow; each row is an icon and its label, and a press takes the Kraft tint. The Library's Group control opens the same menu shell for Group by; its settings gear opens the same shell for Density and Dark mode. Below a separator that menu is the one global door: a Categories and collections row carrying the two taxonomy marks side by side, and Trash with its trash glyph, each pushing its route; the flag build adds a Voice Feature row between them, its microphone glyph in Faded Thread like the trash, pushing the feature's own screen.
- **Dialogs:** Centered on a 50% black overlay, Warm Paper content at 10px radius, 24px padding, a Thread Line border, the dialog shadow, and a ghost close X top-right; fading in 200ms, out 150ms.
- **Confirm sheet:** The one destructive question the app asks: a title in the serif voice, the sentence that says what confirming destroys, a ghost Keep, and one Rejection Red confirm in the footer. It wears the same plate as every sheet, and Keep, a drag, the scrim, or Android's Back all report the same cancel fact, so a question never writes by accident. Its confirm can carry a longer accessible name when the visible word is ambiguous — "Delete permanently" reads "Delete this design permanently" to a screen reader.

### History

- **Event cards:** One History entry: Thread Line hairline box (14px radius, 16px/12px padding) with the timestamp in Faded Thread, then the recorded sections as label + lines. Read-only by construction; a correction is a new card.

### The Material uses table

Detail reads `Material / Colour / Role` as three micro-labelled columns on the page, one hairline between uses, each Material name in the medium weight. Its index line leads with the spool mark, the same way every list of a named term does, on Edit and Detail alike. The Role column leads with the role's mark: a Main use in Deep Wood, a Secondary use in Muslin Sage, an Other use in Faded Thread — the same lift to Sanded Wood in dark, because Deep Wood reaches only 2.55:1 against the dark paper. The label stays beside the mark, so the table never asks the Owner to read a colour. Edit keeps the plain label: a form names what it is asking for and marks nothing.

### The journey rail (signature)

One rounded tab row on the detail's Unbleached Paper ground: four equal tabs, all four always visible, each carrying its stage label over a picture glyph and its image count, so an empty stage reads 0 where work is missing. The row is Warm Paper inside a Thread Line hairline at the 14px radius, and the thin divider between two tabs shows only where no fill touches it. The row spends no colour on which stages hold work: the count already says how many images a stage has, and a second fill for it only stripes the row. The selected tab takes the 10px radius in both schemes and the one fill that says where the Owner is: Deep Wood with Unbleached Paper ink in light, lifted to Sanded Wood under ink in dark, because Deep Wood reaches only 2.55:1 against the dark paper. The fill travels to its tab in 180ms on a strong ease-out and the selected label takes the fill's ink with it; a press dips the tab's content 4% in 120ms and moves no fill. The active stage's row sits beneath the tabs as one horizontal line of 3:4 thumbs (10px radius; the selected one carries a 2px Sanded Wood border) ending in the dashed add-card. Pressing another stage starts its row at its oldest image; pressing the selected stage closes the row. When the last attach leaves a notice, one line sits 8px under the tabs in the muted voice — a refused camera, a failed write, or a count of picked files the Design already held. A skipped duplicate is a count, not a failure, and the block otherwise stays as it was.

### The gallery pager (signature)

The Detail's visual home, on the detail's Unbleached Paper ground: a 3:4 plate inset to the page's gutters, carrying a Thread Line hairline and a 10px radius, walking every image in order and bounded at both ends. The stage is the photography ground when it holds an image, and the image is fitted whole on it — a 3:4 photograph fills the stage, while a screenshot, receipt or whiteboard keeps its edges on the ground. The journey counter sits top-left as a translucent-black pill with a 15% white hairline — the stage name in 12px semibold white, then `· 7 / 19`; the stage word cross-fades as a swipe crosses into another stage. The notes button sits at the bottom right as a matching pill with a notebook glyph and the count; it opens the notes sheet. The stage block beneath the pager is the thumbnail navigation: the active stage's row lists its images oldest first and ends in the dashed add-card. With no image selected, the stage becomes a Kraft mount with the dashed frame: `No photography yet` when the journey is empty, `No {Stage} images yet` when the chosen stage is; a journey with no images shows neither counter nor notes button.

### The attach sheet (signature)

The plus card's one question: two equal tiles side by side — Take photo and Choose from library — each a whole target with a 32px glyph in Faded Thread over its name, on a plate of its own inside the shared sheet. Neither tile is a choice that stays chosen, so neither takes the Deep Wood fill; a press dips the tile in Kraft instead. The title names the stage the card sat on — "Add images to Prototype" — and the camera and library that follow are the system's own screens and keep the platform's look. Only this one question is drawn here.

### Paper sheets (signature)

The current image's notes open in one bottom sheet: a floating Unbleached Paper card, inset 12px from the screen's sides, under its status bar, and above its bottom safe area, its content detent following the card's measured height, with no paper card floating above the page. All four corners take the sheet's 16px radius, so the card reads as a plate laid over the screen rather than a panel joined to its edge. Every sheet is a plate: an inset dashed frame in Faded Thread, 8px inside the card's edge, and a 24px body gutter on every side, so the frame stands 16px clear of the content all the way around and reads as the plate's rim rather than a second border beside every field. Fields keep 16px between them; the title and the closing row each stand a 24px section clear of what they bracket. A sheet opened above another steps one tone deeper — Kraft, then the deep Kraft — so the stack gains depth without a shadow; the tone clamps at the deepest step. The card settles in 200ms, inside the Quiet Turn budget, and no sheet draws a drag handle. The header carries `Notes (n)` and a ghost X; Add note expands the inline composer beneath it. The composer's field is Warm Paper on the sheet with a Thread Line stroke, and focus turns the stroke Sage; the caret and selection follow the same Sage. The composer is keyboard-aware, keeps its draft through a refusal, and disables Save while the draft is empty; only the list below scrolls, so the header and composer never leave the screen. Notes read oldest first with the same two-step delete. Note dates are Mono-small in Faded Thread, note text Body in Ink Thread, and an armed note's trash becomes a Rejection Red "Delete" button.

The same wrapper carries Edit's four sheets and the choice sheets they open, the create form's taxonomy and new-entry sheets, the status and decision sheets, the Library's search, filter, and attach sheets, and every confirm sheet; none of them draws a drag handle. Each opens with its title in the serif voice and one ghost X, labelled after its sheet — "Close category and collection", "Close add material", "Close material", "Close new material", "Close new category", "Close new collection", "Close status", "Close decision". The taxonomy sheet holds Category and Collection as two select-shelled fields, the same on the create form and in Edit; a field opens its own choice sheet above it — one tone deeper, the options in one Thread Line box, the chosen row filled solid Deep Wood under Unbleached Paper ink and the row that clears the choice in Faded Thread until it is chosen — and a choice writes at once; the picker closes back to the taxonomy sheet below, which stays open. On the create form, each field carries a ghost "New category" or "New collection" action beneath it, and a new-entry sheet stacks above the taxonomy sheet as one focused name field whose Return submits, plus the Collection's optional year; Add to list completes it, and Cancel or the header's X returns to the taxonomy sheet's fields untouched; a completed create selects the new entry there. A choice sheet pins its title and X above a list that scrolls alone, so a long list never carries the way out off the top, and the title counts what the field offers, so a list clipped at the plate edge still says how much sits below it. The filter sheet takes that arrangement further: its body sets the card's ceiling, its title and Done row stay pinned, and the two facet lists share the room left between them, each scrolling inside its own box while the sheet itself never scrolls. Closing that sheet, or any sheet, takes the keyboard with it — even when the page beneath still holds the field that opened it. Add material sets Material, which opens the same choice sheet, over a ghost "New material" action, then Colour and Role — the three roles drawn as one radio row each inside a Thread Line box, the mark trailing where the choice lists carry their selected fill — and closes on a footer of ghost Cancel and primary "Add to design". Edit material writes those three fields as they change and is left by its header's X or its footer's Done, which flushes the typed colour; the Material use's two-step trash sits at the footer's leading edge, Faded Thread at rest and becoming the Rejection Red "Remove" button once armed. New material stacks above Add material as one focused name field whose Return submits; Add to list completes it, and Cancel or the header's X returns to the Add sheet's Material, Colour, and Role untouched. Opening a choice sheet dismisses the keyboard first, so a picker never slides up under keys the Colour field already raised. Every sheet's fields stay above the keyboard.

### Status and decision sheets (signature)

The Status sheet keeps the four Statuses that carry a Design onward — Concept, In Development, Approved, Produced — in one Thread Line box, each row the whole 44dp target, the current one filled Deep Wood with a check and Unbleached Paper ink. Rejected ends the Design rather than moving it on, so it sits a full section below that list in a box of its own; its row carries a chevron and opens the why fields instead of writing at once, while the rows above stay put and the current check stays with them. An open rejection form takes the Kraft tint on the Rejected row and continues into the shared Reason and Potential improvements fields, closed by the destructive "Reject design" action in the footer. Deep Wood marks where the Design is; Rejection Red marks the one way it ends.

The decision block — present when a Design has a latest decision or is Rejected without one — sits directly under Detail's identity and above the gallery: a Thread Line box (14px radius, 16px/12px padding) with `Latest decision · {date}` in Mono-small, `Rejected · {reason}` or `Rejected · no reason recorded` in Body, and `Potential improvements: …` in the muted voice. "Add a decision" belongs only to a Rejected Design; it opens a sheet prefilled from the latest decision, with the same two optional fields and "Save decision" disabled until one has text. The block reads the latest decision Event, not the current Status, so a revived Design keeps the rejection it records.

**The Separate Exit Rule.** The one Status that ends a Design never shares a box with the Statuses that move it onward. Its own row opens the why; a press meant for Produced must not land on the ending.

### The image detail (signature)

A full-screen near-black photography ground with white ink. The stage label sits top-left at 12px semibold 70% white, with a ghost close control opposite. The image is fit whole inside a bounded half-screen stage, inset to the screen's 24px margin, and a file that cannot be read keeps the dashed frame there with one line saying so — never a glyph. Classification is one pill per kind: the selected pill is white with near-black text; the rest are 40% white strokes that fill to 10% white when pressed. Notes read on the photography ground with 60% white dates and 15% white hairlines. Remove waits as red text at the end of the page, under its hairline; it asks its one question in a 14px white/10 block, and a failed removal says so beside the control. Rejection Red lifts to Photography Red on this surface, because the light scheme's red does not reach the readable floor on the ground. No paper surface enters this screen.

### Dictation (signature)

The Design Edit screen's one voice path, behind the build-time flag: a 40px full-bleed ledge of blurred paper at the screen's bottom with one 24px microphone glyph in a 56px circle, the Library FAB's twin, peeking 28px out of the ledge's top edge, its centre on the Thread Line. The state caption rides 16px above the circle in a full-round Unbleached Paper capsule with one Thread Line edge, only when the state has words; the capsule takes touches, so the form behind it cannot be hit through it, and the mic's own label carries the state, so the capsule is not announced twice. The resting dock is the mic alone, and "Edit with voice" is its accessible name. The bar is square and edge to edge, its background the form's own blur under an 80% Unbleached Paper veil; it is the world's second blur carve-out, and it absorbs touches, so the form behind it can never be hit through the bar. The circle is Deep Wood at rest and 50% Deep Wood while the feature is unavailable; its caption is the calm voice — "Voice not ready", "Microphone off", or "Nothing heard" — or the engine's own sentence when a run fails: "Speech recognition could not start." when the microphone never opened, otherwise the engine's message or "Speech recognition stopped.". Its tap answers with one light haptic in the press's frame and one small overshoot under 200ms — the world's one bounce — over the shared press beat. The tap opens the dictation sheet at full in that same frame and starts the run; the mic is not a stop control, and it carries no live state, no ring, and no waveform. The dock arrives in the Quiet Turn: one fade with a rise of one peek — the distance the circle stands above the ledge, enough to start it under the screen's edge — on the world's ease-out, so every mount brings it up from the bottom rather than blinking it in. The arrival holds one quiet beat before it starts, so it begins as the surface that was leaving clears instead of being spent under it. The form's scroll gains 84px above the safe area so no field sits under the dock. Reduced motion keeps every tonal change, the bar's blur and veil, and the arrival's fade, and drops the dip, the bounce, and the dock's rise. The mic hides while an editing sheet is open, until the Edit read seeds, while the keyboard is up with no run live, and whenever a run is live or a final or kept text exists. It never returns at settle; only the sheet's Clear brings it back.

The mic's tap, never a draft, is the handoff: the dictation sheet opens full on the shared wrapper's spring while the run starts, and the mic leaves. The sheet is the recording's home — the shared plate, no shadow, no blur. It opens at full and stays there for the whole run, its body two fifths of the screen's height from the opening tap until Clear; a first final never moves it, and neither does settle. Its strip is one index line at its head — "Listening" with a Sage mic glyph at its left once the run is open, the peek strip included, and "Transcribing…" or "Heard" in the muted voice with no glyph — and, while the run listens, the run's remaining time as a waveform meter on that same line, between the word and the chevron: thirty Sanded Wood stations, one per two seconds of the sixty, each a full-radius bar standing on a twenty-point box whose fixed silhouette leans over a gentle arch, arriving station by station from the left as the word lands and draining from the right station by station to nothing inside the Quiet Turn; the meter is chrome, never a control, and it is the only live time indication — no number, no level — and it leaves with the word when the run stops listening. A ghost chevron at the trailing end is the strip's one control and points the way the sheet goes — up to expand a peeked strip, down to peek a full one — with the whole strip its target and one label riding it; closed is reachable only through the footer's Clear, so no stray gesture can end a recording, and a drag that catches the strip rests it at its peek, the header alone with the run still going. The body carries the kept text and the run's finals, and one drafting mark while the open slice drafts, and nothing else: the finalized slices in ink in arrival order, each its own block, an append run's kept text first, and never a draft's words, because the engine rewrites the open slice on every draft and only a final enters the sheet; the drafting mark sits flush in the next-sentence slot under the newest final, with no chip, fill, or rule: a 20px spool and "Drafting…" in Sanded Wood with a dashed Muslin Sage thread feeding between them, one twelve-point cycle every 600ms, translate only, arriving on the slice's first draft in the finals' fade and short rise, half the travel, and fading out in the 90ms exit on its final; Reduce Motion freezes the thread; each final arrives in a fade and a short rise inside the Quiet Turn, with no caret and no typing. While the run listens the body fills that height with a real scroll that follows its newest final, and a manual scroll up suspends the follow until the Owner returns to the bottom. At settle the body is the whole post-speech text, settled in ink from its first word, in the same height, which scrolls once the text outgrows it; there is no ink turn, because every final was already ink. The footer, bottom right, carries one of three: Stop alone — a square glyph beside its word, the primary fill — for the whole live run, from the opening frame and with or without a final; Continue, a mic glyph beside its word, with Clear, a restart glyph beside its word in the ghost fill, once the run has settled; nothing while the finals settle. Clear is never offered mid-run: it wipes the whole kept text, closes the sheet, and returns the mic. A silent Continue run keeps the kept text, leaves the sheet where it rests, and shows "Nothing heard" for two seconds. Stop never moves the sheet: a run stopped at full stays full through the finals settling and at settled, and the sixty-second cap lands where Stop lands. Continue pressed while text is settled appends: the kept text stays in ink and the new run's pre-speech text continues beneath it, until Clear, a pre-flight failure, or the visit's end wipes it.

The form beneath is inert through every live phase — the run opening, listening, and the finals settling — so a field can never open the keyboard or an editor while the microphone is open; the sheet's body stays scrollable, because the Owner's own scroll is how the follow is suspended; at settled the form is live again and the sheet can peek while the Owner edits. A run with no text yet settles with the sheet where it is; a silent first run closes it and returns the mic. The notice's fact is the settled Transcript: one that carries no text speaks "Nothing heard" in the caption slot for two seconds; a first run with nothing to keep opens no sheet and returns the mic, and a Continue run keeps its text and the sheet where Stop leaves it. Leaving Edit stops and discards; backgrounding is the one settle that peeks, so a run with text stops and rests at its strip while its transcript settles — the Owner is leaving the screen — a run with no text closes its sheet, and backgrounding while the microphone is still opening cancels the start and returns to idle. Nothing in this phase writes to the Design.

The flag build's diagnostics strip is pinned under the header and stands outside this grammar: one collapsed mono line for the last run, expanding to that run's times, per-slice ends, raw final text, four settings switches, the corpus folder picker, and the LLM benchmark's run control with its last measurement and its failure line. It is developer tooling — flat, unbranded, in the mono voice — it keeps its last run in memory alone (a picked corpus folder is the one thing it writes to, and it writes only there), and it goes inert with the form while the microphone is live. No Owner-facing screen imitates it, and it imitates none.

**The review sheet** is what the settled Transcript proposes, on the same shared plate with its title and its ghost X — "Close review sheet" — and nothing in it is editable. Its stage line stands under the header in the muted voice and is announced politely: "Sorting into fields" until the last row lands, then "Review"; a sheet whose extraction settled with no rows shows no stage, because there is nothing to review. The final Transcript reads under its own "Heard" label above the proposed fields, so a misheard word can be told from a misread field. Only the fields the dictation touched appear, grouped as Identity, Specification, and Creative direction under their index lines with a mono count, in the form's own declaration order; Specification and Creative direction each carry one ghost All/None toggle at the line's end, and Identity carries none. Each section's rows sit in one Thread Line box: a readable row is a checkbox — the form's label in the muted voice over its change, "Not set" where the field was empty, an arrow between the two — taking the Deep Wood fill, its check, and Unbleached Paper ink when checked, and carrying the field name and the change in its accessible name. Choice rows show resolved taxonomy names, never ids. A value that cannot be read — rejected by the validator, or a stored id that no longer resolves — is no control at all: its label over "could not read" in the muted voice. When the extraction model fails, the rule-owned rows stand with one muted line naming the fields to enter by hand, and when the failure leaves no row that line stands alone. A sheet whose extraction ran and found nothing says "Nothing to add" and offers no Apply; neither empty state shows the stage line or offers Apply. A speech failure shows its one sentence with Dismiss as its one recovery action. The footer carries a ghost Dismiss and the primary Apply, disabled while any row is still pending and while nothing is checked; Apply writes the checked rows in one action and the sheet closes. Rows arrive progressively inside the Quiet Turn — the rule-owned rows first, the model's rows appending under their section — and Reduce Motion resolves the arrival on the spot; at large text sizes the rows grow and wrap rather than clip, so the stages, rows, and footer stay legible.

**The Review Sheet Rule.** What a Dictation proposes is never written unread. The sheet shows every change as a from → to beside the final Transcript, pre-checked only where the field was empty — the one non-nullable field's row therefore never starts checked — and nothing in the sheet is editable. Apply writes the checked subset in one action through the Edit visit's own write, so the fields are ordinary fields afterwards and the visit closes as one Event; there is no undo, no banner, and no highlight. A value the validator rejected, or a stored id that no longer resolves, reads "could not read" and carries no checkbox, so unreadable output never reaches the Design. A settled sheet with no rows shows no Review stage and offers no Apply: an extraction that ran and found nothing says "Nothing to add", and a failed extraction's line naming the fields to enter by hand stands alone.

**The Draft Mark Rule.** While the engine drafts the open slice, the sheet's next-sentence slot carries one mark and nothing else: a 20px spool and "Drafting…" in Sanded Wood, a dashed Muslin Sage thread feeding between them, and no chip, fill, or rule around them — the mark sits flush with the finals' own text. The spool is what the Owner holds, the thread is the work in progress. The mark arrives on the slice's first provisional in the finals' fade and a short rise, half their travel, carries no word of the draft, and fades out in the 90ms exit on the slice's final; its thread is the world's one loop, one twelve-point cycle every 600ms, and Reduce Motion freezes it. Its spool is the one non-noun spool: the thread's source, never a term mark and never alone. It is chrome, never a control, and silent to assistive technology — the strip's "Listening" is the only spoken state.

**The No-Error-Colour Rule.** A missing Voice Feature and a denied microphone are absences, not failures. "Voice not ready" opens the Voice Feature screen, "Microphone off" opens the system settings, and neither caption — nor the silent recording's "Nothing heard", nor a failed run's own sentence — takes Rejection Red: the caption slot keeps one muted voice.

### The Voice Feature screen (signature)

The feature's own screen, reached from the Library's gear in the flag build; a production build has no door to it, and a deep link lands back in the Library. Its header row carries the ghost back chevron alone, labelled "Back to library" — the one screen that names nothing above its content, because its single block does the naming. The block is one Thread Line box laid on Warm Paper (14px radius, 16px padding, 12px internal gap, no shadow — a box on the page, in the family of the bounded lists, not a card lifted off it): the feature's name in the serif voice, its one published total — 662 MB — in Mono in Faded Thread, one status line in Body, and the one action the state allows.

The status line names the readiness: "Not downloaded", "Downloading {x} of 662 MB" — the running amount in tenths of a megabyte, reading exactly the published label at the total — "Verifying", "Ready offline", "Deleting", or "Download failed". While downloading, one determinate bar per model file runs beneath the line, in download order: each is an 8px full pill tracked in Sanded Wood at 20% with an Ink Thread fill that travels on a clamped spring, wrapped so assistive technology reads it as its percent and its place — "file 2 of 3" — rather than as an empty track, and none names the file. Download and Retry — the primary fill — perform the delivery; Delete waits as an outline button in the ready state and asks its one question on the shared confirm sheet: "Delete the Voice Feature?" over "This removes the Voice Feature from this phone. You can download it again.", a ghost Keep, and the red confirm reading "Delete" with its longer accessible name "Delete the Voice Feature". A transition in flight offers no action, so a second press cannot start a second download; a failure keeps the file's bytes for Retry and says the delivery's one sentence in the muted voice — or "The Voice Feature did not finish. Try again." when it carried none. The screen opens by reading the disk the delivery owns, so a download that survived the last launch reads ready or resumable at once. No model name reaches the screen — the interface says only "Voice Feature" and "662 MB" — and the engine's resident contexts are released before the files are removed, with one outcome reporting both calls.

### The Library's floating action

One 56px Deep Wood circle with a 24px plus glyph in the corner at every density, opening the create screen in one press. It is present on every filtered result, empty states included, so adding is always one press. It keeps its corner as the density changes, and the single view's panel leaves that corner clear.

### The single view (signature)

The Library at density 1: one full-page Design at a time, on a bounded horizontal pager that opens on the first and stops at both ends. The Cover fills the page edge to edge. Over photography a details panel frosts only the image beneath it — a 60% Warm Paper layer at blur intensity 50 — carrying the Design's name in the title voice, then its Status pill beside the one taxonomy line in the mono face; the record row stops short of the FAB's corner, and the panel's bottom padding clears the home indicator. The pager walks the filtered result in the grouping's order, and its counter counts that result. A Design with no Cover keeps the same page with the named plate: the dashed frame is inset on Kraft and ends above a plain paper caption with a Thread Line above it, so the plate's frame is never clipped. The position counter holds the top-right as a pill reading `3 / 12` — translucent black with white ink over photography, Kraft with Ink Thread over the plate — and it is chrome, not a control.

### The Library's search and filters (signature)

The active filter reads back directly under the control band as one wrapping row of pills, each a full capsule on Warm Paper inside a Thread Line hairline: `Search · crep`, `Status · Rejected`, `Status · 3`, `Collection · Spring (2027)`, or `Material · 2`. One value is named and several are counted. The body of a pill opens the sheet that owns it — the query's opens Search, a facet's opens Filter — and its trailing X resets only that facet. The default four Statuses show no pill, so the row exists only while something is narrowed, and the row wraps rather than clipping at the largest text scale.

The search sheet is one focused field over one Search action: it opens holding the submitted query, Return or Search submits the trimmed text and closes the card, an empty submit clears the query, and a dismiss leaves the query unchanged.

The filter sheet is the Library's decision surface. Its title and its Done row are pinned; between them sit the five Statuses as icon-led pills and two bounded lists. The four Statuses that move a Design on sit in a 2×2 index — Concept on Kraft, In Development on Muslin Sage, Approved on Sanded Wood, Produced on Deep Wood — and Rejected takes its own line below a leader rule, so the Separate Exit Rule reads at a glance. Every pill is a 44dp target carrying its Status's 16px icon and its 14px label; a chosen pill takes its own fill while its ink and glyph cross to that fill's ink. Collection and Material follow as two lists, each under its index line — the term's mark, then the name, then the mono count — with its rows drawn by the shared choice row: a chosen row takes the Deep Wood fill and a trailing check. A facet with nothing to offer reads one quiet line — "No collections yet." / "No materials yet." — rather than an empty box. A choice applies live behind the card; the card's own rows never scroll, only each facet list does. Clear filters stands at the footer's leading edge, disabled while every facet sits at its default, and resets the three facets while keeping the query; Done closes. On a short, wide window the Status pills sit in a leading column beside the two lists; at an accessibility text scale of 1.5 or more they stack one per row, so no label ever breaks inside a word.

### Loading frames

A slow first read holds the loaded layout's own shape in muted tone — bars where the values will be, the same gutters, blocks, trough, and rows. The frame stays still: no pulse, no shimmer, no loop, because the world's one loop is the drafting thread. It names the wait once and never offers a control. Edit's frame names it only to assistive technology, because a line of placeholder copy inside a block would read as that field's content; it holds the hero's blocks and Status pill, the section trough with neither segment filled, and one section's rows, so nothing moves when the Design lands. The dictation dock is not part of it and makes its own arrival after the fields are there.

### Empty states

Two shapes, one voice. A page with nothing in it centres one quiet title in the subtitle face, the sentence that explains the absence beneath it, and the one primary action that fills it — the empty Library and the empty Trash read as the same kind of place, not as an error. Inside a list, an absence is one muted line that takes the row's gutter, with a Thread Line beneath it when another row follows — "No materials added", "No categories yet." The last row of an editable list is a muted plus and the words that add one, on the same row rhythm and press wash as the rows above. No illustration, no glyph beyond that plus, and no dashed frame where a sentence is enough.

### Empty covers

One dashed frame for every missing Cover, drawn on a Kraft Layer mount and inset so it never touches the card or page edge. The frame uses Faded Thread for contrast. A single-view page sets the Design's name inside it in the display face and says "No photography yet"; a tile keeps the name in the card body and says "No cover" at the 12px floor. The pager's own frame says "No photography yet", or "No {Stage} images yet" for an empty chosen stage, and carries no Design name — the identity block above already names it. No glyph, no illustration.

## Do's and Don'ts

### Do:

- **Do** resolve every color through the slot table in Colors — wood is `primary`, sage is `secondary`, Kraft is `muted`/`accent`.
- **Do** separate with Thread Line hairlines and group with one bounded box — square outside, rounded inside, rows divided by a top hairline — or a Kraft mount; let tone carry the hierarchy.
- **Do** name every section on one index line: a muted Label-small, a Thread Line rule to the edge, and a mono count when the section can be counted.
- **Do** lead a list that names one of the Owner's terms with that term's mark, and keep the name beside it — the mark is a second cue, never the only one.
- **Do** give every editable row one trailing pencil in Faded Thread and the Kraft press wash; Status carries neither.
- **Do** end an open text row on its one check, right-aligned after the field — a 40px Deep Wood square, never an overlay and never a floating action.
- **Do** read the Library's active filter back as one wrapping row of pills under the control band — one value named, several counted; the default four Statuses show none.
- **Do** mark every empty attach point with the dashed frame — an empty stage, a missing cover, an add action — and use Faded Thread when the frame must be read against Kraft.
- **Do** keep Cormorant for titles only, DM Sans for information, DM Mono for dates, ids, and measurements.
- **Do** put persistent chrome over photography in translucent-black pills with white ink, and keep persistent paper chrome off the photograph.
- **Do** answer a press on press-in in 120ms — the 0.98 dip under its Kraft wash — and keep every arrival and exit inside 200ms.
- **Do** bring the dictation dock in on a rise of one peek under the Quiet Turn's fade, and keep that fade while Reduce Motion drops the rise; hold one quiet beat before it starts so the arrival is never spent under the surface that was leaving.
- **Do** lay out inside safe-area insets and end every scroll in 48px of breathing room.
- **Do** write empty and error states plainly, in sentence case, with one action — and name terminology from `GLOSSARY.md`.
- **Do** hold a loading screen's own shape in muted tone with one busy label for assistive technology, and leave it still.

### Don't:

- **Don't** introduce any accent hue beyond wood, sage, and red.
- **Don't** lift a card with a shadow heavier than the 5% whisper; no glass, no gradients, no blur backdrops — the single view's details panel may blur only the photography beneath it, and the flag build's dictation footer may blur the form beneath its full-bleed bar.
- **Don't** set a status in anything but a pill — never a rectangle, a banner, or a colored row.
- **Don't** mark a single choice with a check; the Deep Wood fill and the ink crossing are its mark. The check belongs to multiple choice.
- **Don't** use a term mark alone, as a substitute for the name, or for anything that is not one of the Owner's five nouns; it never stands in for a Status's glyph.
- **Don't** turn the filter's Statuses into a list; they are five named pills, and the ending Status takes its own line below the four that move a Design on.
- **Don't** fill an empty stage with illustration or icon decoration; the dashed frame is the empty state.
- **Don't** place persistent paper chrome on a photograph; use the translucent-black pill. Only a menu or sheet the Owner opens may be paper over an image.
- **Don't** colour a missing Voice Feature, a denied microphone, a silent recording, or a failed engine run as an error; the caption slot keeps one muted voice, and the unavailable captions open the way out.
- **Don't** fold the flag build's diagnostics strip into the Owner's grammar, or imitate it on an Owner-facing screen; it is developer tooling in the mono voice and stays that way.
- **Don't** announce a save with a toast or a banner; History is a screen the Owner opens.
- **Don't** animate an entrance longer than 200ms, or with a spring that bounces.
- **Don't** add a second pure white or a near-black fill to the paper world; Warm Paper is its one white. The near-black ground belongs to photography, and the scrim behind a sheet or dialog is the only black over paper.
- **Don't** pulse or shimmer a loading frame; the world's one loop is the drafting thread.
